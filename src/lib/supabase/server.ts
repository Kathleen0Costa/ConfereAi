import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseConfig } from "./config";
import type { Database } from "./database.types";

export async function supabase() {
  const config = supabaseConfig();
  if (!config) throw new Error("Supabase ainda não configurado.");
  const jar = await cookies();
  return createServerClient<Database>(config.url, config.key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) {
        try {
          values.forEach(({ name, value, options }) =>
            jar.set(name, value, options),
          );
        } catch {
          // Server Components depend on Proxy to refresh cookies.
        }
      },
    },
  });
}

export const authorization = cache(async () => {
  await connection();
  if (!supabaseConfig()) return null;
  const db = await supabase();
  const { data, error } = await db.auth.getUser();
  if (error || !data.user) return null;
  const result = await db
    .from("unit_memberships")
    .select(
      "organizational_unit_id, organizational_units!inner(id,name,acronym), profiles!inner(full_name)",
    )
    .eq("user_id", data.user.id)
    .eq("active", true)
    .eq("role", "admin")
    .order("organizational_unit_id");
  const membership = result.data?.[0];
  if (!membership) return null;
  return {
    db,
    user: data.user,
    unit: membership.organizational_units,
    name: membership.profiles.full_name,
  };
});

export async function requireAdmin() {
  const session = await authorization();
  if (!session) redirect("/login");
  return session;
}
