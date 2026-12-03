import Link from "next/link";
import { Empty, PageHeading } from "@/components/sections";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/features/barcode/search-bar";
import { CheckForm } from "@/features/inventory/check-form";
import { inventory } from "@/features/inventory/queries";
import { UnlistedFab } from "@/features/unlisted/fab";
import { requireAdmin } from "@/lib/supabase/server";
import { dataOrThrow, locations } from "@/lib/data";
import { brl, dateTime, patrimony, uuid } from "@/lib/domain";

export default async function Page({
  params,
  searchParams,
}: PageProps<"/inventarios/[id]/conferencia">) {
  const { id } = await params;
  const session = await inventory(id);
  const { db, unit } = await requireAdmin();
  const { q, scan, camera, bem } = await searchParams;
  const path = `/inventarios/${id}/conferencia`;
  const number = patrimony.safeParse(q);
  const snapshot = uuid.safeParse(bem);
  let rows = snapshot.success
    ? dataOrThrow(
        await db
          .from("inventory_session_assets")
          .select("*")
          .eq("inventory_session_id", id)
          .eq("id", snapshot.data),
      )
    : number.success
      ? dataOrThrow(
          await db
            .from("inventory_session_assets")
            .select("*")
            .eq("inventory_session_id", id)
            .eq("asset_number_snapshot", number.data),
        )
      : [];
  if (number.success && !snapshot.success && !rows.length)
    rows = dataOrThrow(
      await db
        .from("inventory_session_assets")
        .select("*")
        .eq("inventory_session_id", id)
        .eq("previous_asset_number_snapshot", number.data)
        .order("asset_number_snapshot")
        .limit(100),
    );
  const selected = rows.length === 1 ? rows[0] : null;
  const result = selected
    ? await db
        .from("inventory_checks")
        .select("*")
        .eq("inventory_session_asset_id", selected.id)
        .maybeSingle()
    : null;
  if (result?.error)
    throw new Error("Não foi possível consultar o resultado anterior.");
  const saved = result?.data || null;
  const actor = saved
    ? await db
        .from("profiles")
        .select("full_name")
        .eq("id", saved.updated_by)
        .maybeSingle()
    : null;
  const outside = number.success && !rows.length && !snapshot.success;
  const extras = outside
    ? dataOrThrow(
        await db
          .from("unlisted_assets")
          .select("id,description")
          .eq("inventory_session_id", id)
          .eq("asset_number", number.data),
      )
    : [];
  const official = outside
    ? dataOrThrow(
        await db
          .from("assets")
          .select("id")
          .eq("organizational_unit_id", unit.id)
          .eq("asset_number", number.data)
          .limit(1),
      )
    : [];
  const active = session.status === "active";

  return (
    <>
      <Link className="text-link" href={`/inventarios/${id}`}>
        {session.title}
      </Link>
      <PageHeading
        title="Conferência de inventário"
        description={`Exercício ${session.reference_year}`}
        actions={
          <Button asChild variant="outline">
            <Link href={`/inventarios/${id}/pendencias`}>Ver pendências</Link>
          </Button>
        }
      />
      {!active && (
        <p className="notice">
          Esta conferência está bloqueada para alterações.
        </p>
      )}
      <SearchBar
        path={path}
        query={typeof q === "string" ? q : ""}
        lookup
        autoOpen={camera === "1"}
        key={String(q) + String(camera)}
      />
      {q && !number.success && (
        <p role="alert" className="notice danger">
          Informe um número patrimonial válido.
        </p>
      )}
      {rows.length > 1 && (
        <section className="card stack">
          <h2>Mais de um bem com o patrimônio anterior</h2>
          <ul className="record-list">
            {rows.map((item) => (
              <li key={item.id}>
                <Link
                  className="text-link"
                  href={`${path}?bem=${item.id}${scan === "1" ? "&scan=1" : ""}`}
                >
                  {item.asset_number_snapshot} · {item.description_snapshot}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {selected && (
        <>
          <section className="card stack">
            <h2>
              {selected.asset_number_snapshot} · {selected.description_snapshot}
            </h2>
            <dl className="detail-grid">
              <div>
                <dt>Patrimônio anterior</dt>
                <dd>{selected.previous_asset_number_snapshot || "—"}</dd>
              </div>
              <div>
                <dt>Unidade responsável</dt>
                <dd>{selected.responsible_unit_code_snapshot}</dd>
              </div>
              <div>
                <dt>Conservação no SIAD</dt>
                <dd>{selected.original_conservation_state_snapshot || "—"}</dd>
              </div>
              <div>
                <dt>Valor</dt>
                <dd>{brl(selected.acquisition_value_snapshot)}</dd>
              </div>
            </dl>
            {saved && (
              <p className="notice">
                {saved.located ? "Localizado" : "Não localizado"} ·{" "}
                {dateTime(saved.updated_at)} ·{" "}
                {actor?.data?.full_name || "Administrador"}
              </p>
            )}
            {!saved && (
              <span className="badge" data-color="sand">
                Pendente de conferência
              </span>
            )}
            <Link
              className="text-link"
              href={`/patrimonio/${selected.asset_id}`}
            >
              Consultar bem e histórico
            </Link>
          </section>
          {active && (
            <CheckForm
              key={selected.id}
              snapshot={selected.id}
              saved={saved}
              session={id}
              choices={await locations()}
              scanned={scan === "1"}
            />
          )}
        </>
      )}
      {outside && (
        <section className="card stack">
          <h2>Patrimônio fora da listagem</h2>
          <p>
            Este número patrimonial não consta na listagem oficial. Deseja
            registrar o bem como encontrado fora da listagem?
          </p>
          {official.length > 0 && (
            <p className="notice">
              O bem existe no patrimônio geral e está fora do snapshot desta
              conferência.
            </p>
          )}
          {extras.map((item) => (
            <Link
              key={item.id}
              className="text-link"
              href={`/bens-nao-listados/${item.id}`}
            >
              Já registrado · {item.description}
            </Link>
          ))}
          {active && !extras.length && (
            <div>
              <Button asChild>
                <Link
                  href={`/bens-nao-listados/novo?session=${id}&number=${encodeURIComponent(number.data)}`}
                >
                  Registrar bem
                </Link>
              </Button>
            </div>
          )}
        </section>
      )}
      {!selected && !rows.length && !outside && !q && (
        <Empty
          title="Identifique um bem"
          description="Escaneie a etiqueta ou digite o número patrimonial para iniciar."
        />
      )}
      {active && <UnlistedFab session={id} />}
    </>
  );
}
