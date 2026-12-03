import { PageHeading } from "@/components/sections";
import { requireAdmin } from "@/lib/supabase/server";

export default async function Page() {
  const { unit, name } = await requireAdmin();
  return (
    <>
      <PageHeading title="Configurações" />
      <section className="card stack">
        <h2>Contexto de trabalho</h2>
        <dl className="detail-grid">
          <div>
            <dt>Unidade</dt>
            <dd>{unit.name}</dd>
          </div>
          <div>
            <dt>Conta</dt>
            <dd>{name}</dd>
          </div>
          <div>
            <dt>Idioma</dt>
            <dd>Português do Brasil</dd>
          </div>
          <div>
            <dt>Fuso horário</dt>
            <dd>America/Sao_Paulo</dd>
          </div>
          <div>
            <dt>Moeda</dt>
            <dd>Real (BRL)</dd>
          </div>
        </dl>
      </section>
    </>
  );
}
