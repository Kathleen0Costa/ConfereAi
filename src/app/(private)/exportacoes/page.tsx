import Link from "next/link";
import { Empty, PageHeading } from "@/components/sections";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/supabase/server";
import { dataOrThrow } from "@/lib/data";
import { dateTime } from "@/lib/domain";

export default async function Page() {
  const { db, unit } = await requireAdmin();
  const rows = dataOrThrow(
    await db
      .from("export_logs")
      .select("id,filename,file_format,generated_at,profiles(full_name)")
      .eq("organizational_unit_id", unit.id)
      .order("generated_at", { ascending: false })
      .limit(60),
  );
  return (
    <>
      <PageHeading
        title="Exportações"
        description="Gere relatórios gerenciais e consulte os arquivos emitidos."
      />
      <section className="card stack">
        <h2>Patrimônio geral</h2>
        <div className="actions">
          {["xlsx", "csv", "pdf"].map((format) => (
            <Button key={format} asChild variant="outline">
              <a href={`/api/exportar?kind=assets&format=${format}`}>
                {format.toUpperCase()}
              </a>
            </Button>
          ))}
          <Button asChild variant="outline">
            <Link href="/consulta">Exportação filtrada</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/inventarios">Relatórios por inventário</Link>
          </Button>
        </div>
      </section>
      <h2>Exportações recentes</h2>
      {rows.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Arquivo</th>
                <th>Formato</th>
                <th>Gerado em</th>
                <th>Responsável</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.filename}</td>
                  <td>{row.file_format.toUpperCase()}</td>
                  <td>{dateTime(row.generated_at)}</td>
                  <td>{row.profiles?.full_name || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="Nenhuma exportação registrada" />
      )}
    </>
  );
}
