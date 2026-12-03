import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Empty, PageHeading } from "@/components/sections";
import { requireAdmin } from "@/lib/supabase/server";
import { dataOrThrow } from "@/lib/data";
import { dateTime } from "@/lib/domain";

const entities: Record<string, string> = {
  complexes: "Complexo",
  rooms: "Sala",
  employees: "Servidor",
  inventory_sessions: "Conferência",
  inventory_checks: "Resultado de conferência",
  unit_memberships: "Vínculo de acesso",
  unlisted_assets: "Bem fora da listagem",
  import_batches: "Importação",
  export_logs: "Exportação",
  inventory_checklists: "Checklist",
  inventory_checklist_items: "Tarefa",
  inventory_reminders: "Lembrete",
  profiles: "Perfil",
};

export async function Logs({
  audit,
  page: raw,
}: {
  audit?: boolean;
  page?: string | string[];
}) {
  const { db, unit } = await requireAdmin();
  const page =
    typeof raw === "string" && /^\d{1,5}$/.test(raw)
      ? Math.max(1, Number(raw))
      : 1;
  const from = (page - 1) * 30;
  const result = audit
    ? await db
        .from("audit_logs")
        .select(
          "id,created_at,previous_data,new_data,action,entity_type,profiles(full_name)",
          { count: "exact" },
        )
        .eq("organizational_unit_id", unit.id)
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, from + 29)
    : await db
        .from("asset_history")
        .select(
          "id,created_at,previous_data,new_data,event_type,assets(id,asset_number),profiles(full_name)",
          { count: "exact" },
        )
        .eq("organizational_unit_id", unit.id)
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, from + 29);
  const rows = dataOrThrow({
    data: result.data || null,
    error: result.error,
  } as { data: typeof result.data; error: typeof result.error });
  return (
    <>
      <PageHeading
        title={audit ? "Auditoria" : "Histórico patrimonial"}
        description={
          audit
            ? "Operações administrativas registradas na unidade."
            : "Importações, conferências e alterações nos bens oficiais."
        }
      />
      {rows.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Evento</th>
                <th>Registro</th>
                <th>Responsável</th>
                <th>Data e hora</th>
                <th>Detalhes</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    {"event_type" in row
                      ? row.event_type
                      : {
                          INSERT: "Criação",
                          UPDATE: "Alteração",
                          login: "Login",
                          logout: "Logout",
                        }[row.action] || row.action}
                  </td>
                  <td>
                    {"assets" in row
                      ? row.assets && (
                          <Link href={`/patrimonio/${row.assets.id}`}>
                            {row.assets.asset_number}
                          </Link>
                        )
                      : entities[row.entity_type] || row.entity_type}
                  </td>
                  <td>{row.profiles?.full_name || "Sistema"}</td>
                  <td>{dateTime(row.created_at)}</td>
                  <td>
                    <details>
                      <summary>Ver registro</summary>
                      <p className="small">Dados anteriores</p>
                      <pre className="log-data">
                        {JSON.stringify(row.previous_data, null, 2)}
                      </pre>
                      <p className="small">Dados registrados</p>
                      <pre className="log-data">
                        {JSON.stringify(row.new_data, null, 2)}
                      </pre>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="Nenhuma operação registrada" />
      )}
      <div className="actions">
        {page > 1 && (
          <Button asChild variant="outline">
            <Link href={`?page=${page - 1}`}>Anterior</Link>
          </Button>
        )}
        {page * 30 < (result.count || 0) && (
          <Button asChild variant="outline">
            <Link href={`?page=${page + 1}`}>Próxima</Link>
          </Button>
        )}
      </div>
    </>
  );
}
