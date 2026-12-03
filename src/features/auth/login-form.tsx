"use client";

import { useActionState, useState } from "react";
import { Eye, EyeSlash, GoogleLogo, SignIn } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { login, loginWithGoogle } from "./actions";

export function LoginForm({
  initialMessage,
  showGoogle,
}: {
  initialMessage: string;
  showGoogle: boolean;
}) {
  const [error, action, busy] = useActionState(login, "");
  const [googleError, google, googleBusy] = useActionState(loginWithGoogle, "");
  const [visible, setVisible] = useState(false);
  return (
    <>
      <form action={action} className="stack">
        <label>
          E-mail
          <input
            name="email"
            type="email"
            placeholder="seu.email@exemplo.gov.br"
            autoComplete="username"
            required
          />
        </label>
        <label htmlFor="password">Senha</label>
        <div className="password">
          <input
            id="password"
            name="password"
            type={visible ? "text" : "password"}
            autoComplete="current-password"
            required
          />
          <button
            className="icon-button"
            type="button"
            aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeSlash size={20} /> : <Eye size={20} />}
          </button>
        </div>
        {(error || googleError || initialMessage) && (
          <p role="alert" className="notice danger">
            {error || googleError || initialMessage}
          </p>
        )}
        <Button disabled={busy || googleBusy}>
          <SignIn size={19} />
          {busy ? "Entrando…" : "Entrar"}
        </Button>
      </form>
      {showGoogle && (
        <>
          <div className="divider">
            <span>ou</span>
          </div>
          <form action={google} className="stack">
            <Button variant="outline" disabled={busy || googleBusy}>
              <GoogleLogo size={19} />
              {googleBusy ? "Conectando…" : "Entrar com Google"}
            </Button>
          </form>
        </>
      )}
    </>
  );
}
