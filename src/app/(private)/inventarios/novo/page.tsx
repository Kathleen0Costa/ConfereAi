import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { PageHeading } from "@/components/sections";
import { createInventory } from "@/features/inventory/actions";
import { requireAdmin } from "@/lib/supabase/server";
import { saoPaulo } from "@/lib/domain";

export default async function Page() {
  await requireAdmin();
  return (
    <>
      <Link className="text-link" href="/inventarios">
        Inventários
      </Link>
      <PageHeading
        title="Novo inventário"
        description="A listagem oficial será fixada ao iniciar a conferência."
      />
      <ActionForm
        action={createInventory}
        className="card stack"
        label="Criar inventário"
      >
        <div className="form-grid">
          <label>
            Título
            <input name="title" required maxLength={160} />
          </label>
          <label>
            Exercício
            <input
              name="year"
              type="number"
              min={1900}
              max={2200}
              defaultValue={new Intl.DateTimeFormat("pt-BR", {
                year: "numeric",
                timeZone: saoPaulo,
              }).format(new Date())}
              required
            />
          </label>
          <label>
            Início
            <input name="start" type="date" required />
          </label>
          <label>
            Prazo final
            <input name="deadline" type="date" required />
          </label>
        </div>
        <label>
          Descrição
          <textarea name="description" maxLength={3000} />
        </label>
      </ActionForm>
    </>
  );
}
