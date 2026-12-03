import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { LocationFields } from "@/components/location-fields";
import { Button } from "@/components/ui/button";
import { PageHeading } from "@/components/sections";
import { updateAsset } from "@/features/assets/actions";
import { dataOrThrow, locations } from "@/lib/data";
import {
  assetStatus,
  brl,
  conservation,
  dateTime,
  destination,
  identification,
  uuid,
} from "@/lib/domain";
import { requireAdmin } from "@/lib/supabase/server";

export default async function Page({ params }: PageProps<"/patrimonio/[id]">) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { db, unit } = await requireAdmin();
  const result = await db
    .from("assets")
    .select("*")
    .eq("organizational_unit_id", unit.id)
    .eq("id", id)
    .maybeSingle();
  if (result.error) throw new Error("Não foi possível consultar o bem.");
  if (!result.data) notFound();
  const row = result.data;
  const [options, checkResult, historyResult] = await Promise.all([
    locations(),
    db
      .from("inventory_checks")
      .select(
        "id,located,updated_at,inventory_session_id,profiles!inventory_checks_updated_by_fkey(full_name)",
      )
      .eq("asset_id", id)
      .eq("organizational_unit_id", unit.id)
      .order("updated_at", { ascending: false })
      .limit(50),
    db
      .from("asset_history")
      .select("id,event_type,created_at,profiles(full_name)")
      .eq("asset_id", id)
      .eq("organizational_unit_id", unit.id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  const checks = dataOrThrow(checkResult);
  const history = dataOrThrow(historyResult);
  const status = assetStatus(row.last_located, row.current_destination);
  const fields = [
    ["Patrimônio atual", row.asset_number],
    ["Patrimônio anterior", row.previous_asset_number],
    ["Código da unidade", row.responsible_unit_code],
    ["Conservação no SIAD", row.original_conservation_state],
    ["Valor patrimonial", brl(row.acquisition_value)],
    [
      "Complexo",
      options.complexes.find((item) => item.id === row.complex_id)?.name,
    ],
    ["Sala", options.rooms.find((item) => item.id === row.room_id)?.name],
    [
      "Corresponsável",
      options.employees.find((item) => item.id === row.co_responsible_id)
        ?.full_name,
    ],
    [
      "Conservação atual",
      row.current_conservation_state &&
        conservation[row.current_conservation_state],
    ],
    [
      "Destinação",
      row.current_destination && destination[row.current_destination],
    ],
    [
      "Identificação",
      row.current_identification_type &&
        identification[row.current_identification_type],
    ],
    [
      "Reavaliação",
      row.last_located === true
        ? row.current_destination === "RECOLLECTION"
          ? "Sim"
          : "Não"
        : null,
    ],
    [
      "Última conferência",
      row.last_verified_at && dateTime(row.last_verified_at),
    ],
    ["Observações", row.current_observations],
  ];
  return (
    <>
      <Link className="text-link" href="/patrimonio">
        Patrimônio
      </Link>
      <PageHeading
        title={row.asset_number}
        description={row.description}
        actions={
          <>
            {["xlsx", "csv", "pdf"].map((format) => (
              <Button key={format} asChild variant="outline">
                <a
                  href={`/api/exportar?kind=assets&format=${format}&ids=${id}`}
                >
                  {format.toUpperCase()}
                </a>
              </Button>
            ))}
          </>
        }
      />
      <section className="card stack">
        <div className="actions">
          <h2>Dados do bem</h2>
          <span className="badge" data-color={status.color}>
            {status.label}
          </span>
          {!row.active && <span className="badge">Inativo</span>}
        </div>
        <dl className="detail-grid">
          {fields.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value || "—"}</dd>
            </div>
          ))}
        </dl>
      </section>
      <details className="card">
        <summary>Editar dados atuais</summary>
        <ActionForm
          action={updateAsset.bind(null, id, row.updated_at)}
          label="Salvar alterações"
        >
          <LocationFields
            choices={options}
            required={false}
            initial={{
              complex: row.complex_id || "",
              room: row.room_id || "",
              employee: row.co_responsible_id || "",
            }}
          />
          <div className="form-grid">
            <label>
              Conservação
              <select
                name="condition"
                defaultValue={row.current_conservation_state || ""}
              >
                <option value="">Sem informação</option>
                {Object.entries(conservation).map(([key, label]) => (
                  <option value={key} key={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Destinação
              <select
                name="placement"
                defaultValue={row.current_destination || ""}
              >
                <option value="">Sem informação</option>
                {Object.entries(destination).map(([key, label]) => (
                  <option value={key} key={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Identificação
              <select
                name="label"
                defaultValue={row.current_identification_type || ""}
              >
                <option value="">Sem informação</option>
                {Object.entries(identification).map(([key, label]) => (
                  <option value={key} key={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Observações
            <textarea
              name="notes"
              defaultValue={row.current_observations || ""}
              maxLength={3000}
            />
          </label>
          <label className="field-check">
            <input
              type="checkbox"
              name="active"
              value="1"
              defaultChecked={row.active}
            />{" "}
            Bem ativo
          </label>
        </ActionForm>
      </details>
      <div className="two-cols">
        <section className="card stack">
          <h2>Conferências anteriores</h2>
          {checks.length ? (
            <ul className="record-list">
              {checks.map((item) => (
                <li key={item.id}>
                  <Link
                    className="text-link"
                    href={`/inventarios/${item.inventory_session_id}`}
                  >
                    {item.located ? "Localizado" : "Não localizado"}
                  </Link>
                  <span className="muted small">
                    {dateTime(item.updated_at)} ·{" "}
                    {item.profiles?.full_name || "Administrador"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Nenhuma conferência registrada.</p>
          )}
        </section>
        <section className="card stack">
          <h2>Histórico patrimonial</h2>
          {history.length ? (
            <ul className="record-list">
              {history.map((item) => (
                <li key={item.id}>
                  <strong>{item.event_type}</strong>
                  <span className="muted small">
                    {dateTime(item.created_at)} ·{" "}
                    {item.profiles?.full_name || "Administrador"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Nenhum evento registrado.</p>
          )}
        </section>
      </div>
    </>
  );
}
