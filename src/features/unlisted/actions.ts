"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/components/action-form";
import { mutationMessage } from "@/lib/data";
import {
  conservationSchema,
  formValue,
  nullableUuid,
  optionalText,
  patrimony,
  requiredText,
  uuid,
} from "@/lib/domain";
import { requireAdmin } from "@/lib/supabase/server";

export async function saveUnlisted(
  id: string | null,
  session: string | null,
  fixedNumber: string | null,
  withoutId: boolean,
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const { db, unit } = await requireAdmin();
  const parsed = z
    .object({
      id: nullableUuid,
      session: nullableUuid,
      number: patrimony.nullable(),
      found: requiredText(500),
      description: requiredText(3000),
      condition: conservationSchema,
      complex: uuid,
      room: nullableUuid,
      employee: nullableUuid,
      notes: optionalText(3000),
    })
    .refine(({ room, employee }) => !employee || room)
    .safeParse({
      id,
      session,
      number: withoutId ? null : fixedNumber || form.get("number"),
      found: form.get("found"),
      description: form.get("description"),
      condition: form.get("condition"),
      complex: form.get("complex"),
      room: formValue(form, "room"),
      employee: formValue(form, "employee"),
      notes: formValue(form, "notes"),
    });
  if (!parsed.success)
    return {
      error:
        "Confira o patrimônio e preencha a localização, a descrição e a conservação.",
    };
  const {
    number,
    found,
    description,
    condition,
    complex,
    room,
    employee,
    notes,
  } = parsed.data;
  const values = {
    asset_number: number,
    has_identification: number !== null,
    found_location: found,
    description,
    conservation_state: condition,
    complex_id: complex,
    room_id: room,
    co_responsible_id: employee,
    observations: notes,
  };
  const result = id
    ? await db
        .from("unlisted_assets")
        .update(values)
        .eq("organizational_unit_id", unit.id)
        .eq("id", id)
        .select("id")
        .maybeSingle()
    : await db
        .from("unlisted_assets")
        .insert({
          ...values,
          organizational_unit_id: unit.id,
          inventory_session_id: session,
        })
        .select("id")
        .single();
  if (result.error || !result.data)
    return {
      error: mutationMessage(
        result.error?.code,
        "Confira se a conferência está ativa e se o bem já existe na listagem.",
      ),
    };
  revalidatePath("/bens-nao-listados");
  revalidatePath("/inventarios");
  if (form.get("next") === "yes")
    redirect(
      session
        ? `/inventarios/${session}/conferencia?camera=1`
        : "/bens-nao-listados/novo?camera=1",
    );
  if (!id) redirect(`/bens-nao-listados/${result.data.id}?salvo=1`);
  return { success: "Bem atualizado." };
}

export async function reviewUnlisted(
  id: string,
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const { db, unit } = await requireAdmin();
  const parsed = z
    .object({
      id: uuid,
      status: z.enum(["pending", "under_review", "reconciled", "archived"]),
      match: nullableUuid,
    })
    .safeParse({
      id,
      status: form.get("status"),
      match: formValue(form, "match"),
    });
  if (!parsed.success) return { error: "Selecione uma situação válida." };
  const { status, match } = parsed.data;
  const result = await db.rpc("review_unlisted", {
    unit_id: unit.id,
    record_id: id,
    target: status,
    match_id: match,
  });
  if (result.error)
    return {
      error: mutationMessage(
        result.error.code,
        "A conciliação exige um bem oficial com o mesmo número. Outras alterações exigem uma conferência aberta.",
      ),
    };
  revalidatePath("/bens-nao-listados");
  return { success: "Situação atualizada." };
}
