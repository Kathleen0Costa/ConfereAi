import { NextResponse } from "next/server";
import { authorization, supabase } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (!code || !supabaseConfig())
    return NextResponse.redirect(new URL("/login?erro=google", url));
  const db = await supabase();
  const { error } = await db.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/login?erro=google", url));
  const access = await authorization();
  if (!access) {
    await db.auth.signOut({ scope: "local" });
    return NextResponse.redirect(new URL("/login?erro=acesso", url));
  }
  await db.rpc("log_access", { unit_id: access.unit.id, event: "login" });
  return NextResponse.redirect(new URL("/dashboard", url));
}
