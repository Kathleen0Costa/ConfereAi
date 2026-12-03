import Link from "next/link";
import { Plus } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Empty, PageHeading } from "@/components/sections";
import { allPages } from "@/lib/data";
import { dateTime, inventoryStatus } from "@/lib/domain";
import { requireAdmin } from "@/lib/supabase/server";

export default async function Page() {
  const { db, unit } = await requireAdmin();
  const rows = await allPages((from, to) =>
    db
      .from("inventory_sessions")
      .select("*")
      .eq("organizational_unit_id", unit.id)
      .order("reference_year", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to),
  );
  return (
    <>
      <PageHeading
        title="Inventários"
        description="Gerencie a conferência anual e consulte os exercícios anteriores."
        actions={
          <Button asChild>
            <Link href="/inventarios/novo">
              <Plus size={18} /> Novo inventário
            </Link>
          </Button>
        }
      />
      {rows.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Conferência</th>
                <th>Exercício</th>
                <th>Situação</th>
                <th>Prazo</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <Link href={`/inventarios/${row.id}`}>{row.title}</Link>
                  </td>
                  <td>{row.reference_year}</td>
                  <td>
                    <span className="badge">{inventoryStatus[row.status]}</span>
                  </td>
                  <td>{dateTime(row.deadline_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          title="Nenhum inventário cadastrado"
          description="Crie uma conferência para definir o exercício e o prazo."
          href="/inventarios/novo"
          action="Criar inventário"
        />
      )}
    </>
  );
}
