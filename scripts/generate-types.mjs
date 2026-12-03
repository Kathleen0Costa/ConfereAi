import { writeFile } from "node:fs/promises";
import { format } from "prettier";
import { schemaDb } from "./schema-db.mjs";

const db = await schemaDb();
const query = async (sql) => (await db.query(sql)).rows;
const enums =
  await query(`select t.typname as name, array_agg(e.enumlabel order by e.enumsortorder) as values
  from pg_type t join pg_enum e on e.enumtypid=t.oid join pg_namespace n on n.oid=t.typnamespace
  where n.nspname='public' group by t.typname order by t.typname`);
const columns =
  await query(`select table_name, column_name, udt_name, is_nullable, column_default, is_generated
  from information_schema.columns where table_schema='public' order by table_name, ordinal_position`);
const relationships =
  await query(`select src.relname as source, dst.relname as target, c.conname as name,
  array(select attname from unnest(c.conkey) with ordinality k(num,position)
    join pg_attribute a on a.attrelid=src.oid and a.attnum=k.num order by k.position) as columns,
  array(select attname from unnest(c.confkey) with ordinality k(num,position)
    join pg_attribute a on a.attrelid=dst.oid and a.attnum=k.num order by k.position) as targets
  from pg_constraint c join pg_class src on src.oid=c.conrelid join pg_class dst on dst.oid=c.confrelid
  where c.contype='f' and src.relnamespace='public'::regnamespace and dst.relnamespace='public'::regnamespace
  order by c.conname`);
const functions =
  await query(`select p.proname as name, p.proargnames as names, p.pronargdefaults as defaults,
  array(select arg_type.typname from unnest(p.proargtypes::oid[]) with ordinality a(oid,position)
    join pg_type arg_type on arg_type.oid=a.oid order by a.position) as types, t.typname as result
  from pg_proc p join pg_type t on t.oid=p.prorettype where p.pronamespace='public'::regnamespace order by p.proname`);
const tables = Object.groupBy(columns, (column) => column.table_name);
const tsType = (type) => {
  if (type.startsWith("_")) return tsType(type.slice(1)) + "[]";
  if (enums.some(({ name }) => type === name))
    return 'Database["public"]["Enums"]["' + type + '"]';
  if (tables[type])
    return 'Database["public"]["Tables"]["' + type + '"]["Row"]';
  if (["numeric", "int2", "int4", "int8"].includes(type)) return "number";
  if (type === "bool") return "boolean";
  if (type === "jsonb") return "Json";
  if (type === "void") return "undefined";
  return "string";
};
const lines = [
  "// Generated from Supabase migrations. Run pnpm db:types to regenerate.",
  "export type Json = string | number | boolean | null | Json[] | { [key: string]: Json | undefined };",
  "export type Database = {",
  "  public: {",
  "    Tables: {",
];
for (const [table, fields] of Object.entries(tables)) {
  lines.push(`      ${table}: {`);
  for (const kind of ["Row", "Insert", "Update"]) {
    lines.push(`        ${kind}: {`);
    for (const field of fields) {
      if (kind !== "Row" && field.is_generated !== "NEVER") continue;
      const nullable = field.is_nullable === "YES";
      const optional =
        kind === "Update" ||
        (kind === "Insert" && (nullable || field.column_default));
      lines.push(
        `          ${field.column_name}${optional ? "?" : ""}: ${tsType(field.udt_name)}${nullable ? " | null" : ""};`,
      );
    }
    lines.push("        };");
  }
  lines.push("        Relationships: [");
  for (const rel of relationships.filter(({ source }) => source === table)) {
    lines.push(
      `          { foreignKeyName: "${rel.name}"; columns: ${JSON.stringify(rel.columns)}; isOneToOne: false; referencedRelation: "${rel.target}"; referencedColumns: ${JSON.stringify(rel.targets)} },`,
    );
  }
  lines.push("        ];", "      };");
}
lines.push("    };", "    Views: Record<never, never>;", "    Functions: {");
for (const { name, names, defaults, types, result } of functions) {
  const args = names
    .map(
      (arg, i) =>
        `${arg}${i >= names.length - defaults ? "?" : ""}: ${tsType(types[i])} | null`,
    )
    .join("; ");
  lines.push(
    `      ${name}: { Args: { ${args} }; Returns: ${tsType(result)} };`,
  );
}
lines.push("    };", "    Enums: {");
for (const { name, values } of enums)
  lines.push(
    `      ${name}: ${values.map((value) => JSON.stringify(value)).join(" | ")};`,
  );
lines.push(
  "    };",
  "    CompositeTypes: Record<never, never>;",
  "  };",
  "};",
  "",
);
lines.push(
  'export type Row<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];',
  "",
);
await writeFile(
  new URL("../src/lib/supabase/database.types.ts", import.meta.url),
  await format(lines.join("\n"), { parser: "typescript" }),
);
await db.close();
