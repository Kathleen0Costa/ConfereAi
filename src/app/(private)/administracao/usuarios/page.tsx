import { ActionForm } from "@/components/action-form";
import { Empty, PageHeading } from "@/components/sections";
import { setUserActive } from "@/features/catalog/actions";
import { allPages } from "@/lib/data";
import { requireAdmin } from "@/lib/supabase/server";

export default async function Page() {
  const { db, unit, user } = await requireAdmin();
  const rows = await allPages((from, to) =>
    db
      .from("unit_memberships")
      .select("id,user_id,active,role,profiles(full_name,email,active)")
      .eq("organizational_unit_id", unit.id)
      .order("id")
      .range(from, to),
  );
  return (
    <>
      <PageHeading
        title="Usuários"
        description="Gerencie o acesso dos administradores já provisionados na unidade."
      />
      {rows.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>E-mail</th>
                <th>Perfil</th>
                <th>Situação</th>
                <th>Acesso</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.profiles?.full_name}</td>
                  <td>{row.profiles?.email}</td>
                  <td>
                    {
                      {
                        admin: "Administrador",
                        checker: "Conferente",
                        viewer: "Consulta",
                      }[row.role]
                    }
                  </td>
                  <td>
                    <span className="badge">
                      {row.active && row.profiles?.active ? "Ativo" : "Inativo"}
                    </span>
                  </td>
                  <td>
                    {row.user_id === user.id ? (
                      "Sua conta"
                    ) : row.role === "admin" ? (
                      <ActionForm
                        compact
                        action={setUserActive.bind(null, row.id)}
                        label={row.active ? "Inativar" : "Ativar"}
                      >
                        <input
                          type="hidden"
                          name="enabled"
                          value={row.active ? "0" : "1"}
                        />
                      </ActionForm>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty />
      )}
    </>
  );
}
