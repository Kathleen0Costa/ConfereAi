"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { authorization, supabase } from "@/lib/supabase/server";
import { googleLoginEnabled, supabaseConfig } from "@/lib/supabase/config";

export async function login(_: string, form: FormData) {
  if (!supabaseConfig()) return "A configuração do Supabase está pendente.";
  const result = z
    .object({ email: z.email(), password: z.string().min(1).max(1024) })
    .safeParse({ email: form.get("email"), password: form.get("password") });
  if (!result.success) return "Informe um e-mail e uma senha válidos.";
  const db = await supabase();
  const { error } = await db.auth.signInWithPassword(result.data);
  if (error)
    return error.status === 429
      ? "Muitas tentativas. Aguarde e tente novamente."
      : "E-mail ou senha inválidos.";
  const access = await authorization();
  if (!access) {
    await db.auth.signOut({ scope: "local" });
    return "Sua conta não está autorizada a acessar o ConfereAI.";
  }
  await db.rpc("log_access", { unit_id: access.unit.id, event: "login" });
  redirect("/dashboard");
}

export async function loginWithGoogle(_: string, _form: FormData) {
  void _form;
  if (!googleLoginEnabled()) return "O acesso com Google está desativado.";
  const env = process.env;
  const origin = z.url().safeParse(env.NEXT_PUBLIC_APP_URL);
  if (!supabaseConfig() || !origin.success)
    return "O acesso com Google ainda não foi configurado.";
  const db = await supabase();
  const { data, error } = await db.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: new URL("/auth/callback", origin.data).href,
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url)
    return "Não foi possível iniciar o acesso com Google.";
  redirect(data.url);
}

export async function logout() {
  if (supabaseConfig()) {
    const access = await authorization();
    if (access)
      await access.db.rpc("log_access", {
        unit_id: access.unit.id,
        event: "logout",
      });
    await (await supabase()).auth.signOut({ scope: "local" });
  }
  redirect("/login");
}
