import Link from "next/link";
import { Plus } from "@phosphor-icons/react/dist/ssr";

export function UnlistedFab({ session }: { session?: string }) {
  const search = session
    ? `/inventarios/${session}/conferencia`
    : "/bens-nao-listados/novo";
  const unidentified =
    "/bens-nao-listados/novo?identified=no" +
    (session ? "&session=" + session : "");
  return (
    <details className="fab">
      <summary className="button button-primary">
        <Plus size={20} /> Registrar bem
      </summary>
      <div className="card stack">
        <Link className="text-link" href={search + "?camera=1"}>
          Escanear patrimônio
        </Link>
        <Link className="text-link" href={search}>
          Digitar número patrimonial
        </Link>
        <Link className="text-link" href={unidentified}>
          Cadastrar bem sem identificação
        </Link>
      </div>
    </details>
  );
}
