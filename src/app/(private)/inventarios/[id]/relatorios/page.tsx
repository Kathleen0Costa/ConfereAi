import Link from "next/link";
import { PageHeading } from "@/components/sections";
import { Button } from "@/components/ui/button";
import { inventory, inventoryTotals } from "@/features/inventory/queries";

const reports = {
  all: "Listagem do inventário",
  located: "Bens localizados",
  missing: "Bens não localizados",
  pending: "Pendências",
  recollection: "Passíveis de recolhimento",
  reassessment: "Necessitam de reavaliação",
  unlisted: "Fora da listagem",
  unidentified: "Sem identificação patrimonial",
  progress: "Progresso da conferência",
};

export default async function Page({
  params,
}: PageProps<"/inventarios/[id]/relatorios">) {
  const { id } = await params;
  const session = await inventory(id);
  const totals = await inventoryTotals(id);
  const pending = totals.total - totals.checked;
  return (
    <>
      <Link className="text-link" href={`/inventarios/${id}`}>
        {session.title}
      </Link>
      <PageHeading
        title="Relatórios do inventário"
        description={`Exercício ${session.reference_year}`}
      />
      <section className="card stack">
        <h2>Planilha oficial</h2>
        {pending > 0 && (
          <p role="status" className="notice">
            Exportação parcial. {pending} bem(ns) pendente(s) ficarão com o
            resultado em branco.
          </p>
        )}
        {session.status === "draft" ? (
          <p className="muted">
            Inicie a conferência para gerar a planilha oficial.
          </p>
        ) : (
          <div>
            <Button asChild>
              <a href={`/api/exportar?kind=official&session=${id}`}>
                Exportar planilha oficial
              </a>
            </Button>
          </div>
        )}
      </section>
      <section className="card stack">
        <h2>Relatórios gerenciais</h2>
        <ul className="record-list">
          {Object.entries(reports).map(([key, label]) => (
            <li key={key}>
              <strong>{label}</strong>
              <div className="actions">
                {["xlsx", "csv", "pdf"].map((format) => (
                  <Button key={format} asChild variant="outline">
                    <a
                      aria-label={`${label} em ${format.toUpperCase()}`}
                      href={`/api/exportar?kind=${["unlisted", "unidentified"].includes(key) ? "unlisted" : "inventory"}&session=${id}&report=${key === "unlisted" ? "all" : key}&format=${format}`}
                    >
                      {format.toUpperCase()}
                    </a>
                  </Button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
