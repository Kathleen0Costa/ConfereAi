import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { PageHeading } from "@/components/sections";
import { transitionInventory } from "@/features/inventory/actions";
import { Overview } from "@/features/inventory/overview";
import { inventory } from "@/features/inventory/queries";
import { inventoryStatus } from "@/lib/domain";

const transitions = {
  draft: [["active", "Iniciar conferência"]],
  active: [
    ["paused", "Pausar"],
    ["completed", "Finalizar"],
  ],
  paused: [
    ["active", "Retomar"],
    ["completed", "Finalizar"],
  ],
  completed: [
    ["archived", "Arquivar"],
    ["active", "Reabrir"],
  ],
  archived: [["active", "Reabrir"]],
} as const;

export default async function Page({ params }: PageProps<"/inventarios/[id]">) {
  const { id } = await params;
  const session = await inventory(id);
  const base = `/inventarios/${id}`;
  return (
    <>
      <Link className="text-link" href="/inventarios">
        Inventários
      </Link>
      <PageHeading
        title={session.title}
        description={`Exercício ${session.reference_year} · ${inventoryStatus[session.status]}`}
        actions={
          <>
            {session.status === "active" && (
              <Button asChild>
                <Link href={base + "/conferencia"}>Conferir bens</Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href={base + "/checklists"}>Checklists</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={base + "/relatorios"}>Relatórios</Link>
            </Button>
          </>
        }
      />
      {session.description && <p className="muted">{session.description}</p>}
      <details className="card">
        <summary>Gerenciar situação</summary>
        <div className="actions" style={{ marginTop: ".75rem" }}>
          {transitions[session.status].map(([target, label]) => (
            <ActionForm
              compact
              key={target}
              action={transitionInventory.bind(null, id)}
              label={label}
            >
              <input type="hidden" name="target" value={target} />
              {label === "Reabrir" && (
                <label>
                  Justificativa
                  <input name="reason" required maxLength={2000} />
                </label>
              )}
              {target === "completed" && (
                <label className="field-check">
                  <input type="checkbox" required /> Confirmo a finalização
                </label>
              )}
            </ActionForm>
          ))}
        </div>
      </details>
      <Overview session={session} />
    </>
  );
}
