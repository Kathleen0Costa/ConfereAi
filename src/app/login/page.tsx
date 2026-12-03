import { redirect } from "next/navigation";
import {
  Barcode,
  Buildings,
  ShieldCheck,
  MapPin,
} from "@phosphor-icons/react/dist/ssr";
import { Brand } from "@/components/brand";
import { LoginForm } from "@/features/auth/login-form";
import { authorization } from "@/lib/supabase/server";
import { googleLoginEnabled } from "@/lib/supabase/config";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await authorization()) redirect("/dashboard");
  const { erro } = await searchParams;
  const message =
    erro === "acesso"
      ? "Sua conta não está autorizada a acessar o ConfereAI."
      : erro === "google"
        ? "O acesso com Google não foi concluído."
        : "";
  return (
    <main className="login">
      <section className="login-story" aria-label="ConfereAI">
        <Brand />
        <div className="login-story-content">
          <div className="login-unit">
            <MapPin size={16} /> 1ª Unidade Regional · Belo Horizonte
          </div>
          <h1>
            Gestão patrimonial
            <br />
            simplificada.
          </h1>
          <p>
            Consulte os bens da unidade, organize a conferência anual e
            acompanhe o progresso do inventário.
          </p>
          <ul>
            <li>
              <Barcode size={22} weight="duotone" />
              <span>Conferência com a câmera do celular</span>
            </li>
            <li>
              <Buildings size={22} weight="duotone" />
              <span>Consulta por complexo, sala e corresponsável</span>
            </li>
          </ul>
        </div>
        <p className="login-footer">
          Departamento de Estradas de Rodagem de Minas Gerais
        </p>
      </section>
      <section className="login-auth">
        <div className="login-form">
          <div className="mobile-brand">
            <Brand />
          </div>
          <h2>Entrar no ConfereAI</h2>
          <p className="muted intro">Acesse com sua conta institucional.</p>
          <LoginForm
            initialMessage={message}
            showGoogle={googleLoginEnabled()}
          />
          <p className="access-note">
            <ShieldCheck size={17} /> Acesso restrito a usuários autorizados
          </p>
        </div>
      </section>
    </main>
  );
}
