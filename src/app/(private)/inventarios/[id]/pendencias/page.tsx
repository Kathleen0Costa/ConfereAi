import Link from "next/link";
import { Empty, PageHeading } from "@/components/sections";
import { Button } from "@/components/ui/button";
import { inventory } from "@/features/inventory/queries";
import { dataOrThrow } from "@/lib/data";
import { requireAdmin } from "@/lib/supabase/server";

export default async function Page({
  params,
  searchParams,
}: PageProps<"/inventarios/[id]/pendencias">) {
  const { id } = await params;
  const session = await inventory(id);
  const { db, unit } = await requireAdmin();
  const { pagina } = await searchParams;
  const page =
    typeof pagina === "string" && /^\d{1,5}$/.test(pagina)
      ? Math.max(1, Number(pagina))
      : 1;
  const path = `/inventarios/${id}`;
  const { count, rows } = dataOrThrow(
    await db.rpc("pending_assets", {
      unit_id: unit.id,
      session_id: id,
      start_row: (page - 1) * 30,
    }),
  ) as {
    count: number;
    rows: {
      id: string;
      asset_number_snapshot: string;
      description_snapshot: string;
    }[];
  };
  return (
    <>
      <Link className="text-link" href={path}>
        {session.title}
      </Link>
      <PageHeading
        title="Pendências"
        description={`${count} bem(ns) ainda não conferido(s).`}
      />
      {rows.length ? (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Patrimônio</th>
                  <th>Descrição</th>
                  <th>Situação</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} data-color="sand">
                    <td>
                      <Link href={`${path}/conferencia?bem=${row.id}`}>
                        {row.asset_number_snapshot}
                      </Link>
                    </td>
                    <td>{row.description_snapshot}</td>
                    <td>
                      <span className="badge" data-color="sand">
                        Pendente
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="actions">
            {page > 1 && (
              <Button asChild variant="outline">
                <Link href={`?pagina=${page - 1}`}>Anterior</Link>
              </Button>
            )}
            {page * 30 < count && (
              <Button asChild variant="outline">
                <Link href={`?pagina=${page + 1}`}>Próxima</Link>
              </Button>
            )}
          </div>
        </>
      ) : (
        <Empty
          title={count ? "Nenhum registro nesta página" : "Nenhuma pendência"}
        />
      )}
    </>
  );
}
