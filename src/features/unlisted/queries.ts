import "server-only";
import type { AssetFilters } from "@/features/assets/queries";
import { requireAdmin } from "@/lib/supabase/server";
import { allPages } from "@/lib/data";

const like = (text: string) => "%" + text.replace(/[\\%_]/g, "\\$&") + "%";
const orTerm = (text: string) =>
  '"' + like(text).replaceAll("\\", "\\\\").replaceAll('"', '\\"') + '"';

export async function unlistedQuery(
  filters: AssetFilters,
  session?: string,
  withoutId = false,
) {
  const { db, unit } = await requireAdmin();
  const sessions =
    filters.year && !session
      ? await allPages((from, to) =>
          db
            .from("inventory_sessions")
            .select("id")
            .eq("organizational_unit_id", unit.id)
            .eq("reference_year", filters.year!)
            .order("id")
            .range(from, to),
        )
      : null;
  return (from: number, to: number) => {
    let query = db
      .from("unlisted_assets")
      .select(
        "*,complexes(name),rooms:rooms!unlisted_assets_room_id_complex_id_organizational_unit_id_fkey(name),employees(full_name)",
        { count: "exact" },
      )
      .eq("organizational_unit_id", unit.id);
    if (session) query = query.eq("inventory_session_id", session);
    if (sessions)
      query = query.in(
        "inventory_session_id",
        sessions.length
          ? sessions.map(({ id }) => id)
          : ["00000000-0000-0000-0000-000000000000"],
      );
    if (withoutId || filters.unidentified)
      query = query.eq("has_identification", false);
    if (filters.complex) query = query.eq("complex_id", filters.complex);
    if (filters.room) query = query.eq("room_id", filters.room);
    if (filters.employee)
      query = query.eq("co_responsible_id", filters.employee);
    if (filters.noRoom) query = query.is("room_id", null);
    if (filters.noEmployee) query = query.is("co_responsible_id", null);
    if (filters.condition)
      query = query.eq("conservation_state", filters.condition);
    if (filters.number)
      query = query.ilike("asset_number", like(filters.number));
    if (filters.description)
      query = query.ilike("description", like(filters.description));
    if (filters.q && filters.scan) query = query.eq("asset_number", filters.q);
    else if (filters.q)
      query = query.or(
        `asset_number.ilike.${orTerm(filters.q)},description.ilike.${orTerm(filters.q)}`,
      );
    if (
      filters.label ||
      filters.placement ||
      filters.original ||
      filters.reassess ||
      filters.since ||
      filters.until ||
      filters.min !== undefined ||
      filters.max !== undefined ||
      (filters.status && filters.status !== "unlisted")
    ) {
      query = query.eq("id", "00000000-0000-0000-0000-000000000000");
    }
    const sort =
      filters.sort === "description" ? "description" : "asset_number";
    return query
      .order(sort, { ascending: filters.order !== "desc", nullsFirst: false })
      .order("id")
      .range(from, to);
  };
}
