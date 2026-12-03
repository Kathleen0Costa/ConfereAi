import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Empty, Metrics, PageHeading } from "@/components/sections";
import { allPages, locations } from "@/lib/data";
import { brl, uuid } from "@/lib/domain";
import { requireAdmin } from "@/lib/supabase/server";
import { assetQuery } from "@/features/assets/queries";
import { saveCatalog } from "./actions";

type Kind = "complexos" | "salas" | "servidores";
const headings = {
  complexos: "Complexos",
  salas: "Salas",
  servidores: "Servidores",
};
const scopes = {
  complexos: "complex",
  salas: "room",
  servidores: "employee",
} as const;
type Details = {
  id: string;
  name: string;
  active: boolean;
  complex?: string;
  room?: string | null;
  isDefault?: boolean;
  department?: string;
  description?: string | null;
};

export async function Catalog({ kind, id }: { kind: Kind; id?: string }) {
  const { db, unit } = await requireAdmin();
  if (id && !uuid.safeParse(id).success) notFound();
  const options = await locations();
  let rows: Details[];
  if (kind === "complexos") {
    rows = options.complexes.map((item) => ({
      ...item,
      isDefault: item.is_default,
    }));
  } else if (kind === "salas") {
    rows = (
      await allPages((from, to) =>
        db
          .from("rooms")
          .select("id,name,active,complex_id,description")
          .eq("organizational_unit_id", unit.id)
          .order("name")
          .order("id")
          .range(from, to),
      )
    ).map((item) => ({ ...item, complex: item.complex_id }));
  } else {
    rows = (
      await allPages((from, to) =>
        db
          .from("employees")
          .select("id,full_name,department_label,active,room_id")
          .eq("organizational_unit_id", unit.id)
          .order("full_name")
          .order("id")
          .range(from, to),
      )
    ).map((item) => ({
      ...item,
      name: item.full_name,
      room: item.room_id,
      department: item.department_label,
    }));
  }
  const row = id ? rows.find((item) => item.id === id) : undefined;
  if (id && !row) notFound();
  const scope = { [scopes[kind]]: id };
  const filter = new URLSearchParams(id ? { [scopes[kind]]: id } : {});
  const related = row ? await assetQuery(scope) : null;
  const assets = related ? await allPages((from, to) => related(from, to)) : [];
  const assetStats = row
    ? null
    : await allPages((from, to) =>
        db
          .from("assets")
          .select("id,acquisition_value,complex_id,room_id,co_responsible_id")
          .eq("organizational_unit_id", unit.id)
          .eq("active", true)
          .order("id")
          .range(from, to),
      );
  const stats = new Map<string, { count: number; value: number }>();
  for (const asset of assetStats || []) {
    const key =
      kind === "complexos"
        ? asset.complex_id
        : kind === "salas"
          ? asset.room_id
          : asset.co_responsible_id;
    if (!key) continue;
    const count = stats.get(key) || { count: 0, value: 0 };
    count.count++;
    count.value += asset.acquisition_value;
    stats.set(key, count);
  }
  const nameRoom = (key?: string | null) =>
    options.rooms.find((item) => item.id === key);
  const nameComplex = (key?: string) =>
    options.complexes.find((item) => item.id === key)?.name;
  const linkedRooms =
    kind === "complexos" && row
      ? options.rooms.filter((item) => item.complex_id === row.id)
      : [];
  const employees =
    row && kind !== "servidores"
      ? options.employees.filter((item) =>
          kind === "salas"
            ? item.room_id === row.id
            : linkedRooms.some((room) => room.id === item.room_id),
        )
      : [];
  const mismatches =
    row && kind === "servidores"
      ? assets.filter((asset) => asset.room_id !== row.room)
      : [];

  return (
    <>
      {row && (
        <Link className="text-link" href={"/" + kind}>
          {headings[kind]}
        </Link>
      )}
      <PageHeading
        title={row?.name || headings[kind]}
        description={
          row
            ? row.active
              ? "Cadastro ativo"
              : "Cadastro inativo"
            : "Gerencie os cadastros e consulte os vínculos patrimoniais."
        }
      />
      {row && (
        <>
          <Metrics
            items={[
              { label: "Bens", value: assets.length, color: "blue" },
              {
                label: "Valor patrimonial",
                value: brl(
                  assets.reduce(
                    (sum, asset) => sum + asset.acquisition_value,
                    0,
                  ),
                ),
                color: "blue",
              },
              ...(kind === "complexos"
                ? [
                    { label: "Salas", value: linkedRooms.length },
                    {
                      label: "Bens sem sala",
                      value: assets.filter((asset) => !asset.room_id).length,
                    },
                  ]
                : []),
              ...(kind !== "servidores"
                ? [{ label: "Servidores", value: employees.length }]
                : []),
            ]}
          />
          <div className="actions">
            <Button asChild>
              <Link href={`/consulta?${filter}`}>
                Consultar bens associados
              </Link>
            </Button>
            {["xlsx", "csv", "pdf"].map((format) => (
              <Button key={format} asChild variant="outline">
                <a
                  href={`/api/exportar?kind=assets&format=${format}&${filter}`}
                >
                  {format.toUpperCase()}
                </a>
              </Button>
            ))}
          </div>
          {mismatches.length > 0 && (
            <p className="notice">
              {mismatches.length} bem(ns) associado(s) em sala diferente da
              lotação atual.
            </p>
          )}
          {kind !== "servidores" && (
            <div className="two-cols">
              {kind === "complexos" && (
                <section className="card stack">
                  <h2>Salas</h2>
                  <ul className="record-list">
                    {linkedRooms.map((room) => (
                      <li key={room.id}>
                        <Link className="text-link" href={`/salas/${room.id}`}>
                          {room.name}
                        </Link>
                        <span>
                          {
                            assets.filter((asset) => asset.room_id === room.id)
                              .length
                          }{" "}
                          bem(ns)
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <section className="card stack">
                <h2>Servidores vinculados</h2>
                {employees.length ? (
                  <ul className="record-list">
                    {employees.map((person) => (
                      <li key={person.id}>
                        <Link
                          className="text-link"
                          href={`/servidores/${person.id}`}
                        >
                          {person.full_name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted">Nenhum servidor vinculado.</p>
                )}
              </section>
            </div>
          )}
        </>
      )}
      <details className="card" open={!!row}>
        <summary>{row ? "Editar cadastro" : "Novo cadastro"}</summary>
        <ActionForm
          action={saveCatalog.bind(null, kind, id || null)}
          className="stack"
          label={row ? "Salvar alterações" : "Cadastrar"}
        >
          <div className="form-grid" style={{ marginTop: "1rem" }}>
            <label>
              Nome
              <input
                name="name"
                defaultValue={row?.name}
                required
                maxLength={180}
              />
            </label>
            {kind === "salas" && (
              <label>
                Complexo
                <select
                  name="complex"
                  defaultValue={row?.complex || ""}
                  required
                  aria-readonly={!!row}
                  disabled={!!row}
                >
                  <option value="">Selecione</option>
                  {options.complexes
                    .filter((item) => item.active || item.id === row?.complex)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                </select>
                {row && (
                  <input type="hidden" name="complex" value={row.complex} />
                )}
              </label>
            )}
            {kind === "salas" && (
              <label>
                Descrição
                <input
                  name="description"
                  maxLength={1500}
                  defaultValue={row?.description || ""}
                />
              </label>
            )}
            {kind === "servidores" && (
              <>
                <label>
                  Lotação
                  <input
                    name="department"
                    defaultValue={row?.department}
                    required
                    maxLength={180}
                  />
                </label>
                <label>
                  Sala
                  <select name="room" defaultValue={row?.room || ""}>
                    <option value="">Sem sala vinculada</option>
                    {options.rooms
                      .filter((room) => room.active || room.id === row?.room)
                      .map((room) => (
                        <option key={room.id} value={room.id}>
                          {nameComplex(room.complex_id)} · {room.name}
                        </option>
                      ))}
                  </select>
                </label>
              </>
            )}
            <label className="field-check">
              <input
                type="checkbox"
                name="active"
                value="1"
                defaultChecked={row?.active ?? true}
              />{" "}
              Ativo
            </label>
            {kind === "complexos" && (
              <label className="field-check">
                <input
                  type="checkbox"
                  name="default"
                  value="1"
                  defaultChecked={row?.isDefault}
                />{" "}
                Complexo padrão
              </label>
            )}
          </div>
        </ActionForm>
      </details>
      {!row &&
        (rows.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>
                    {kind === "servidores" ? "Lotação / sala" : "Complexo"}
                  </th>
                  <th>Bens</th>
                  <th>Valor</th>
                  <th>Situação</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Link href={`/${kind}/${item.id}`}>{item.name}</Link>
                    </td>
                    <td>
                      {[
                        item.department,
                        nameComplex(
                          item.complex || nameRoom(item.room)?.complex_id,
                        ),
                        nameRoom(item.room)?.name,
                      ]
                        .filter(Boolean)
                        .join(" · ") || (item.isDefault ? "Padrão" : "—")}
                    </td>
                    <td>{stats.get(item.id)?.count || 0}</td>
                    <td>{brl(stats.get(item.id)?.value || 0)}</td>
                    <td>
                      <span
                        className="badge"
                        data-color={item.active ? "green" : "sand"}
                      >
                        {item.active ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty />
        ))}
    </>
  );
}
