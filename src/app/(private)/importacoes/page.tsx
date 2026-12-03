import { Empty, PageHeading } from "@/components/sections";
import { ImportForm } from "@/features/imports/import-form";
import { requireAdmin } from "@/lib/supabase/server";
import { dataOrThrow } from "@/lib/data";
import { dateTime } from "@/lib/domain";

export default async function Page() {
  const { db, unit } = await requireAdmin();
  const [results, active] = await Promise.all([
    db
      .from("import_batches")
      .select("*")
      .eq("organizational_unit_id", unit.id)
      .order("created_at", { ascending: false })
      .limit(50),
    db
      .from("inventory_sessions")
      .select("id,title")
      .eq("organizational_unit_id", unit.id)
      .eq("status", "active"),
  ]);
  const rows = dataOrThrow(results);
  return (
    <>
      <PageHeading
        title="Importações SIAD"
        description="Revise os dados oficiais antes de atualizar o cadastro patrimonial."
      />
      <ImportForm sessions={dataOrThrow(active)} />
      <h2>Importações recentes</h2>
      {rows.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Arquivo</th>
                <th>Data</th>
                <th>Inseridos</th>
                <th>Atualizados</th>
                <th>Sem alteração</th>
                <th>Inválidos</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.filename}</td>
                  <td>{dateTime(row.created_at)}</td>
                  <td>{row.inserted_rows}</td>
                  <td>{row.updated_rows}</td>
                  <td>{row.skipped_rows}</td>
                  <td>{row.invalid_rows}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="Nenhuma importação registrada" />
      )}
    </>
  );
}
