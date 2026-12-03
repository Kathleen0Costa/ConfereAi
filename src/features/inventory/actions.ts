"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/components/action-form";
import { mutationMessage } from "@/lib/data";
import {
  asLocalTime,
  conservationSchema,
  destinationSchema,
  formValue,
  identificationSchema,
  localDate,
  nullableUuid,
  optionalText,
  requiredText,
  uuid,
} from "@/lib/domain";
import { requireAdmin } from "@/lib/supabase/server";

const inventoryInput = z
  .object({
    title: requiredText(160),
    year: z.coerce.number().int().min(1900).max(2200),
    description: optionalText(3000),
    start: localDate,
    deadline: localDate,
  })
  .refine(({ start, deadline }) => deadline >= start);

export async function createInventory(
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const { db, unit } = await requireAdmin();
  const input = inventoryInput.safeParse({
    title: form.get("title"),
    year: form.get("year"),
    description: formValue(form, "description"),
    start: form.get("start"),
    deadline: form.get("deadline"),
  });
  if (!input.success)
    return {
      error:
        "Preencha o título, o exercício e um prazo igual ou posterior ao início.",
    };
  const { title, year, description, start, deadline } = input.data;
  const result = await db.rpc("create_inventory", {
    unit_id: unit.id,
    name: title,
    year,
    notes: description,
    start_time: asLocalTime(start + "T00:00:00"),
    deadline: asLocalTime(deadline + "T23:59:59"),
  });
  if (result.error || !result.data)
    return { error: mutationMessage(result.error?.code) };
  revalidatePath("/inventarios");
  redirect(`/inventarios/${result.data}`);
}

export async function transitionInventory(
  id: string,
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const { db } = await requireAdmin();
  const input = z
    .object({
      id: uuid,
      target: z.enum(["active", "paused", "completed", "archived"]),
      reason: optionalText(2000),
    })
    .safeParse({
      id,
      target: form.get("target"),
      reason: formValue(form, "reason"),
    });
  if (!input.success)
    return {
      error: "Confirme a ação e informe a justificativa quando necessário.",
    };
  const { error } = await db.rpc("transition_inventory", {
    session_id: id,
    target: input.data.target,
    reason: input.data.reason,
  });
  if (error)
    return {
      error: mutationMessage(
        error.code,
        "A transição não é permitida. A reabertura exige justificativa.",
      ),
    };
  revalidatePath("/inventarios");
  revalidatePath("/dashboard");
  return { success: "Situação da conferência atualizada." };
}

const checkInput = z
  .object({
    snapshot: uuid,
    version: z.coerce.number().int().min(0),
    located: z.enum(["yes", "no"]),
    condition: conservationSchema.nullable(),
    placement: destinationSchema.nullable(),
    label: identificationSchema.nullable(),
    complex: uuid,
    room: nullableUuid,
    employee: nullableUuid,
    notes: optionalText(3000),
  })
  .refine(({ room, employee }) => !employee || room)
  .refine(
    ({ located, condition, placement, label }) =>
      located === "no" || Boolean(condition && placement && label),
  );

export async function saveCheck(
  payload: unknown,
): Promise<ActionResult & { version?: number }> {
  const { db } = await requireAdmin();
  const input = checkInput.safeParse(payload);
  if (!input.success)
    return {
      error: "Confira os campos obrigatórios e os vínculos de localização.",
    };
  const {
    snapshot,
    version,
    located,
    condition,
    placement,
    label,
    complex,
    room,
    employee,
    notes,
  } = input.data;
  const found = located === "yes";
  const result = await db.rpc("save_inventory_check", {
    snapshot_id: snapshot,
    expected_version: version,
    is_located: found,
    condition: found ? condition : null,
    placement: found ? placement : null,
    label: found ? label : null,
    complex,
    room,
    employee,
    notes,
  });
  if (result.error)
    return {
      error: mutationMessage(
        result.error.code,
        "Confira se a conferência está ativa e os vínculos selecionados estão disponíveis.",
      ),
    };
  revalidatePath("/inventarios");
  revalidatePath("/dashboard");
  revalidatePath("/patrimonio");
  return { success: "Conferência salva.", version: result.data ?? undefined };
}
