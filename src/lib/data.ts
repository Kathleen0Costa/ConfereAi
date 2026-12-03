import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import { requireAdmin } from "./supabase/server";

export function dataOrThrow<T>({
  data,
  error,
}: {
  data: T | null;
  error: PostgrestError | null;
}): T {
  if (error || data === null)
    throw new Error("Não foi possível ler os dados do sistema.");
  return data;
}

export async function allPages<T>(
  fetchPage: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>,
) {
  const rows: T[] = [];
  const pageSize = 500;
  for (let from = 0; ; from += pageSize) {
    const page = dataOrThrow(await fetchPage(from, from + pageSize - 1));
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

export async function locations() {
  const { db, unit } = await requireAdmin();
  const [complexes, rooms, employees] = await Promise.all([
    allPages((from, to) =>
      db
        .from("complexes")
        .select("id,name,is_default,active")
        .eq("organizational_unit_id", unit.id)
        .order("name")
        .order("id")
        .range(from, to),
    ),
    allPages((from, to) =>
      db
        .from("rooms")
        .select("id,name,complex_id,active")
        .eq("organizational_unit_id", unit.id)
        .order("name")
        .order("id")
        .range(from, to),
    ),
    allPages((from, to) =>
      db
        .from("employees")
        .select("id,full_name,room_id,active")
        .eq("organizational_unit_id", unit.id)
        .order("full_name")
        .order("id")
        .range(from, to),
    ),
  ]);
  return { complexes, rooms, employees };
}
export type Locations = Awaited<ReturnType<typeof locations>>;

export function mutationMessage(
  code: string | undefined,
  fallback = "Não foi possível salvar. Confira os dados e tente novamente.",
) {
  if (code === "23505") return "Já existe um registro com esses dados.";
  if (code === "23503" || code === "23514")
    return "Verifique os campos e os vínculos selecionados.";
  if (code === "42501") return "Acesso negado.";
  if (code === "40001" || code === "40P01")
    return "O registro foi alterado durante a operação. Consulte a versão atual e tente novamente.";
  return fallback;
}
