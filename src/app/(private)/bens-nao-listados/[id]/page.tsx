import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { PageHeading } from "@/components/sections";
import { reviewUnlisted } from "@/features/unlisted/actions";
import { UnlistedForm } from "@/features/unlisted/form";
import { requireAdmin } from "@/lib/supabase/server";
import { conservation, unlistedStatus, uuid } from "@/lib/domain";

export default async function Page({
  params,
  searchParams,
}: PageProps<"/bens-nao-listados/[id]">) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { db, unit } = await requireAdmin();
  const result = await db
    .from("unlisted_assets")
    .select("*")
    .eq("organizational_unit_id", unit.id)
    .eq("id", id)
    .maybeSingle();
  if (result.error) throw new Error("Não foi possível ler o bem.");
  const row = result.data;
  if (!row) notFound();
  const [session, match] = await Promise.all([
    row.inventory_session_id
      ? db
          .from("inventory_sessions")
          .select("status")
          .eq("id", row.inventory_session_id)
          .maybeSingle()
      : null,
    row.asset_number
      ? db
          .from("assets")
          .select("id")
          .eq("organizational_unit_id", unit.id)
          .eq("asset_number", row.asset_number)
          .maybeSingle()
      : null,
  ]);
  const locked = session && session.data?.status !== "active";
  const canReconcile = Boolean(
    match?.data &&
    row.status !== "reconciled" &&
    ["completed", "archived"].includes(session?.data?.status || ""),
  );
  return (
    <>
      <Link className="text-link" href="/bens-nao-listados">
        Bens fora da listagem
      </Link>
      <PageHeading
        title={row.description}
        description={`${row.asset_number || "Sem identificação patrimonial"} · ${unlistedStatus[row.status as keyof typeof unlistedStatus]}`}
      />
      {(await searchParams).salvo === "1" && (
        <p className="notice success" role="status">
          Bem registrado.
        </p>
      )}
      {locked || row.status === "reconciled" ? (
        <section className="card stack">
          <p>
            {row.found_location} · {conservation[row.conservation_state]}
          </p>
          <p>{row.observations}</p>
          {locked && (
            <p className="notice">
              Esta conferência está bloqueada para alterações.
            </p>
          )}
        </section>
      ) : (
        <UnlistedForm
          row={row}
          session={row.inventory_session_id}
          withoutId={!row.has_identification}
        />
      )}
      {match?.data && (
        <Link className="text-link" href={`/patrimonio/${match.data.id}`}>
          Consultar bem oficial correspondente
        </Link>
      )}
      {(!locked || canReconcile) && (
        <ActionForm
          action={reviewUnlisted.bind(null, id)}
          className="card stack"
          label={canReconcile ? "Conciliar bem" : "Atualizar situação"}
        >
          <h2>Revisão e conciliação</h2>
          {canReconcile ? (
            <input type="hidden" name="status" value="reconciled" />
          ) : (
            <label>
              Situação
              <select name="status" defaultValue={row.status}>
                {Object.entries(unlistedStatus).map(([key, title]) => (
                  <option
                    key={key}
                    value={key}
                    disabled={key === "reconciled" && !match?.data}
                  >
                    {title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <input type="hidden" name="match" value={match?.data?.id || ""} />
        </ActionForm>
      )}
    </>
  );
}
