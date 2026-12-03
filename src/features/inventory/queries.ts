import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/supabase/server";
import { uuid } from "@/lib/domain";
import { dataOrThrow } from "@/lib/data";

export async function inventory(id: string) {
  if (!uuid.safeParse(id).success) notFound();
  const { db, unit } = await requireAdmin();
  const row = await db
    .from("inventory_sessions")
    .select("*")
    .eq("id", id)
    .eq("organizational_unit_id", unit.id)
    .maybeSingle();
  if (row.error) throw new Error("Não foi possível consultar a conferência.");
  if (!row.data) notFound();
  return row.data;
}

const totalsSchema = z.object({
  total: z.number(),
  checked: z.number(),
  located: z.number(),
  missing: z.number(),
  in_use: z.number(),
  recollection: z.number(),
  reassessment: z.number(),
  unlisted: z.number(),
  unidentified: z.number(),
  conditions: z.record(z.string(), z.number()),
  complexes: z.record(z.string(), z.number()),
  rooms: z.record(z.string(), z.number()),
  days: z.record(z.string(), z.number()),
});

export async function inventoryTotals(id: string) {
  const { db } = await requireAdmin();
  return totalsSchema.parse(
    dataOrThrow(await db.rpc("inventory_totals", { session_id: id })),
  );
}
