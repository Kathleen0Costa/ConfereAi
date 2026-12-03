import "server-only";
import { z } from "zod";
import { requireAdmin } from "@/lib/supabase/server";
import { dataOrThrow } from "@/lib/data";
import type { Row } from "@/lib/supabase/database.types";
import {
  conservationSchema,
  destinationSchema,
  identificationSchema,
  localDate,
  patrimony,
  uuid,
} from "@/lib/domain";

const safe = <T extends z.ZodType>(schema: T) =>
  schema.optional().catch(undefined);
export const filtersSchema = z.object({
  q: safe(z.string().trim().max(120)),
  number: safe(z.string().trim().max(100)),
  description: safe(z.string().trim().max(120)),
  complex: safe(uuid),
  room: safe(uuid),
  employee: safe(uuid),
  condition: safe(conservationSchema),
  placement: safe(destinationSchema),
  label: safe(identificationSchema),
  status: safe(z.enum(["located", "missing", "pending", "unlisted"])),
  original: safe(z.string().max(80)),
  noRoom: safe(z.literal("1")),
  noEmployee: safe(z.literal("1")),
  unidentified: safe(z.literal("1")),
  reassess: safe(z.literal("1")),
  min: safe(
    z
      .union([z.number(), z.string().trim().min(1)])
      .pipe(z.coerce.number<string | number>().min(0)),
  ),
  max: safe(
    z
      .union([z.number(), z.string().trim().min(1)])
      .pipe(z.coerce.number<string | number>().min(0)),
  ),
  since: safe(localDate),
  until: safe(localDate),
  year: safe(z.coerce.number().int().min(1900).max(2200)),
  sort: safe(
    z.enum([
      "asset_number",
      "description",
      "acquisition_value",
      "last_verified_at",
    ]),
  ),
  order: safe(z.enum(["asc", "desc"])),
  page: safe(z.coerce.number().int().min(1).max(100000)),
  scan: safe(z.literal("1")),
});
export type AssetFilters = z.infer<typeof filtersSchema>;
type AssetResult = Pick<
  Row<"assets">,
  | "id"
  | "asset_number"
  | "previous_asset_number"
  | "description"
  | "original_conservation_state"
  | "acquisition_value"
  | "complex_id"
  | "room_id"
  | "co_responsible_id"
  | "current_conservation_state"
  | "current_destination"
  | "current_identification_type"
  | "current_observations"
  | "last_verified_at"
  | "last_located"
> & {
  complex_name: string | null;
  room_name: string | null;
  employee_name: string | null;
};
type FilterTotals = {
  count: number;
  value: number;
  located: number;
  missing: number;
  inUse: number;
  recollection: number;
};

export async function assetQuery(
  filters: AssetFilters,
  selected: string[] = [],
) {
  const { db, unit } = await requireAdmin();
  const normalized = { ...filters };
  if (filters.scan && !patrimony.safeParse(filters.q).success)
    normalized.q = "\uFFFD";
  return async (from: number, to: number, includeTotals = false) => {
    const result = dataOrThrow(
      await db.rpc("search_assets", {
        unit_id: unit.id,
        f: normalized,
        selected,
        start_row: from,
        page_size: to - from + 1,
        include_totals: includeTotals,
      }),
    ) as { rows: AssetResult[]; totals: FilterTotals | null };
    return { data: result.rows, totals: result.totals, error: null };
  };
}

export function filterParams(filters: AssetFilters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters))
    if (value !== undefined && value !== "") params.set(key, String(value));
  return params;
}
