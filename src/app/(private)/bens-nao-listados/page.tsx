import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Empty, PageHeading } from "@/components/sections";
import { UnlistedFab } from "@/features/unlisted/fab";
import { requireAdmin } from "@/lib/supabase/server";
import { dataOrThrow } from "@/lib/data";
import { conservation, unlistedStatus } from "@/lib/domain";

export default async function Page({
  searchParams,
}: PageProps<"/bens-nao-listados">) {
  const { db, unit } = await requireAdmin();
  const { identified, status, q, page } = await searchParams;
  const pageNum =
    typeof page === "string" && /^\d{1,5}$/.test(page)
      ? Math.max(1, Number(page))
      : 1;
  let query = db
    .from("unlisted_assets")
    .select("*", { count: "exact" })
    .eq("organizational_unit_id", unit.id);
  if (identified === "yes" || identified === "no")
    query = query.eq("has_identification", identified === "yes");
  if (typeof status === "string" && Object.hasOwn(unlistedStatus, status))
    query = query.eq("status", status);
  if (typeof q === "string" && q.trim())
    query = query.ilike(
      "description",
      "%" +
        q
          .trim()
          .slice(0, 120)
          .replace(/[\\%_]/g, "\\$&") +
        "%",
    );
  const result = await query
    .order("created_at", { ascending: false })
    .order("id")
    .range((pageNum - 1) * 30, pageNum * 30 - 1);
  const rows = dataOrThrow(result);
  const params = new URLSearchParams();
  if (typeof identified === "string") params.set("identified", identified);
  if (typeof status === "string") params.set("status", status);
  if (typeof q === "string") params.set("q", q);
  return (
    <>
      <PageHeading
        title="Bens fora da listagem"
        description="Consulte, revise e concilie os bens encontrados fora do SIAD."
        actions={
          <Button asChild>
            <Link href="/bens-nao-listados/novo">Registrar bem</Link>
          </Button>
        }
      />
      <form className="card search-line" action="/bens-nao-listados">
        <label>
          Descrição
          <input name="q" defaultValue={typeof q === "string" ? q : ""} />
        </label>
        <label>
          Identificação
          <select
            name="identified"
            defaultValue={typeof identified === "string" ? identified : ""}
          >
            <option value="">Todas</option>
            <option value="yes">Com identificação</option>
            <option value="no">Sem identificação</option>
          </select>
        </label>
        <label>
          Situação
          <select
            name="status"
            defaultValue={typeof status === "string" ? status : ""}
          >
            <option value="">Todas</option>
            {Object.entries(unlistedStatus).map(([key, title]) => (
              <option key={key} value={key}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <Button>Filtrar</Button>
      </form>
      {rows.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Patrimônio</th>
                <th>Descrição</th>
                <th>Local em que foi encontrado</th>
                <th>Conservação</th>
                <th>Situação</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} data-color="blue">
                  <td>
                    <Link href={`/bens-nao-listados/${row.id}`}>
                      {row.asset_number || "Sem identificação"}
                    </Link>
                  </td>
                  <td>{row.description}</td>
                  <td>{row.found_location}</td>
                  <td>{conservation[row.conservation_state]}</td>
                  <td>
                    <span className="badge" data-color="blue">
                      {
                        unlistedStatus[
                          row.status as keyof typeof unlistedStatus
                        ]
                      }
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty />
      )}
      <div className="actions">
        {pageNum > 1 && (
          <Button asChild variant="outline">
            <Link href={`?${params}&page=${pageNum - 1}`}>Anterior</Link>
          </Button>
        )}
        {pageNum * 30 < (result.count || 0) && (
          <Button asChild variant="outline">
            <Link href={`?${params}&page=${pageNum + 1}`}>Próxima</Link>
          </Button>
        )}
      </div>
      <UnlistedFab />
    </>
  );
}
