"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/action-form";
import {
  conservationSchema,
  destinationSchema,
  formValue,
  identificationSchema,
  nullableUuid,
  optionalText,
  uuid,
} from "@/lib/domain";
import { mutationMessage } from "@/lib/data";
import { requireAdmin } from "@/lib/supabase/server";

export async function updateAsset(
  id: string,
  expected: string,
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const { db } = await requireAdmin();
  const input = z
    .object({
      id: uuid,
      expected: z.iso.datetime({ offset: true }),
      complex: nullableUuid,
      room: nullableUuid,
      employee: nullableUuid,
      condition: conservationSchema.nullable(),
      placement: destinationSchema.nullable(),
      label: identificationSchema.nullable(),
      notes: optionalText(3000),
    })
    .refine(
      ({ complex, room, employee }) =>
        (!room || complex) && (!employee || room),
    )
    .safeParse({
      id,
      expected,
      complex: formValue(form, "complex"),
      room: formValue(form, "room"),
      employee: formValue(form, "employee"),
      condition: formValue(form, "condition"),
      placement: formValue(form, "placement"),
      label: formValue(form, "label"),
      notes: formValue(form, "notes"),
    });
  if (!input.success)
    return { error: "Confira os dados e os vínculos informados." };
  const { complex, room, employee, condition, placement, label, notes } =
    input.data;
  const { error } = await db.rpc("update_asset", {
    asset_key: id,
    complex,
    room,
    employee,
    condition,
    placement,
    label,
    notes,
    enabled: form.get("active") === "1",
    expected_at: expected,
  });
  if (error) return { error: mutationMessage(error.code) };
  revalidatePath("/patrimonio");
  revalidatePath("/consulta");
  revalidatePath("/historico");
  return { success: "Patrimônio atualizado." };
}
