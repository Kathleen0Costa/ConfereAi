import { PageHeading } from "@/components/sections";
import { requireAdmin } from "@/lib/supabase/server";
import { Overview } from "@/features/inventory/overview";

export default async function Page() {
  const { db, unit } = await requireAdmin();
  const result = await db
    .from("inventory_sessions")
    .select("*")
    .eq("organizational_unit_id", unit.id)
    .eq("status", "active")
    .maybeSingle();
  if (result.error)
    throw new Error("Não foi possível consultar a conferência ativa.");
  return (
    <>
      <PageHeading title="Painel patrimonial" description={unit.name} />
      <Overview session={result.data || undefined} global />
    </>
  );
}
