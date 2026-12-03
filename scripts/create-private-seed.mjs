import { readFile, writeFile } from "node:fs/promises";

const source = process.argv[2];
if (!source)
  throw new Error("Informe o caminho do documento de especificação em UTF-8.");
const text = await readFile(source, "utf8");
const section =
  text.split("### Servidores")[1]?.split("Total esperado: 34 servidores.")[0] ||
  "";
const people = [
  ...section.matchAll(/^(.+?) — (NAF|NT|Oficina|Portaria|Sabará)\s*$/gm),
];
if (people.length !== 34)
  throw new Error("A seção de seed deve conter exatamente 34 servidores.");
const sqlText = (text) => "'" + text.trim().replaceAll("'", "''") + "'";
const values = people
  .map(([, name, department]) => `  (${sqlText(name)},${sqlText(department)})`)
  .join(",\n");
await writeFile(
  new URL("../supabase/seed.local.sql", import.meta.url),
  `begin;
insert into public.employees(organizational_unit_id,full_name,department_label,room_id)
select u.id, p.name, p.department, r.id from public.organizational_units u
cross join (values
${values}
) p(name,department)
left join public.complexes c on c.organizational_unit_id=u.id and c.name='1ª URG'
left join public.rooms r on r.complex_id=c.id and r.name=p.department and p.department in ('NAF','NT','Oficina')
where u.responsible_unit_code='2301701'
on conflict (organizational_unit_id,full_name) do nothing;
commit;
`,
  { flag: "wx" },
);
