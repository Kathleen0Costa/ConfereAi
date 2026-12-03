"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="card stack">
      <h1>Não foi possível carregar a página</h1>
      <p className="muted">Verifique a conexão e tente novamente.</p>
      <div>
        <Button onClick={reset}>Tentar novamente</Button>
      </div>
    </section>
  );
}
