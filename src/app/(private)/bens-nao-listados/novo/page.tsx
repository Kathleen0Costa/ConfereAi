import Link from "next/link";
import { PageHeading } from "@/components/sections";
import { SearchBar } from "@/features/barcode/search-bar";
import { UnlistedForm } from "@/features/unlisted/form";
import { inventory } from "@/features/inventory/queries";
import { requireAdmin } from "@/lib/supabase/server";
import { dataOrThrow } from "@/lib/data";
import { patrimony, uuid } from "@/lib/domain";

export default async function Page({
  searchParams,
}: PageProps<"/bens-nao-listados/novo">) {
  const { db, unit } = await requireAdmin();
  const params = await searchParams;
  const sessionId = uuid.safeParse(params.session);
  const session = sessionId.success ? await inventory(sessionId.data) : null;
  const number = patrimony.safeParse(params.number || params.q);
  const withoutId = params.identified === "no";
  const path = "/bens-nao-listados/novo";
  const official = !number.success
    ? false
    : session
      ? dataOrThrow(
          await db
            .from("inventory_session_assets")
            .select("id")
            .eq("inventory_session_id", session.id)
            .eq("asset_number_snapshot", number.data)
            .limit(1),
        ).length > 0
      : dataOrThrow(
          await db
            .from("assets")
            .select("id")
            .eq("organizational_unit_id", unit.id)
            .eq("asset_number", number.data)
            .limit(1),
        ).length > 0;
  const existing = number.success
    ? dataOrThrow(
        await (
          session
            ? db
                .from("unlisted_assets")
                .select("id,description")
                .eq("inventory_session_id", session.id)
            : db
                .from("unlisted_assets")
                .select("id,description")
                .eq("organizational_unit_id", unit.id)
        )
          .eq("asset_number", number.data)
          .order("created_at", { ascending: false })
          .limit(5),
      )
    : [];
  return (
    <>
      <Link
        className="text-link"
        href={
          session
            ? `/inventarios/${session.id}/conferencia`
            : "/bens-nao-listados"
        }
      >
        Voltar
      </Link>
      <PageHeading
        title={
          withoutId
            ? "Cadastrar bem sem identificação"
            : "Registrar bem fora da listagem"
        }
        description={session?.title}
      />
      {!session && !withoutId && (
        <SearchBar
          path={path}
          lookup
          autoOpen={params.camera === "1"}
          query={number.success ? number.data : ""}
        />
      )}
      {existing.length > 0 && (
        <section className="card stack">
          <h2>Registros com esse número</h2>
          {existing.map((row) => (
            <Link
              className="text-link"
              key={row.id}
              href={`/bens-nao-listados/${row.id}`}
            >
              {row.description}
            </Link>
          ))}
        </section>
      )}
      {official ? (
        <p className="notice">
          Esse patrimônio já integra a listagem oficial aplicável.
        </p>
      ) : session && session.status !== "active" ? (
        <p className="notice">A conferência não está ativa.</p>
      ) : (
        <UnlistedForm
          session={session?.id}
          number={number.success ? number.data : null}
          withoutId={withoutId}
        />
      )}
    </>
  );
}
