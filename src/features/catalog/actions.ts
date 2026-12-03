"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/components/action-form";
import { mutationMessage } from "@/lib/data";
import {
  formValue,
  nullableUuid,
  optionalText,
  requiredText,
  uuid,
} from "@/lib/domain";
import { requireAdmin } from "@/lib/supabase/server";

export async function saveCatalog(
  kind: "complexos" | "salas" | "servidores",
  id: string | null,
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const { db, unit } = await requireAdmin();
  if (!nullableUuid.safeParse(id).success)
    return { error: "Registro inválido." };
  const common = z
    .object({ name: requiredText(180), active: z.boolean() })
    .safeParse({ name: form.get("name"), active: form.get("active") === "1" });
  if (!common.success) return { error: "Informe o nome." };
  const { name, active } = common.data;
  let result;
  if (kind === "complexos") {
    const values = { name, active, is_default: form.get("default") === "1" };
    result = id
      ? await db
          .from("complexes")
          .update(values)
          .eq("organizational_unit_id", unit.id)
          .eq("id", id)
          .select("id")
          .maybeSingle()
      : await db
          .from("complexes")
          .insert({ ...values, organizational_unit_id: unit.id })
          .select("id")
          .single();
  } else if (kind === "salas") {
    const input = z
      .object({ complex: uuid, description: optionalText(1500) })
      .safeParse({
        complex: form.get("complex"),
        description: formValue(form, "description"),
      });
    if (!input.success) return { error: "Selecione o complexo da sala." };
    const values = { name, active, description: input.data.description };
    result = id
      ? await db
          .from("rooms")
          .update(values)
          .eq("organizational_unit_id", unit.id)
          .eq("id", id)
          .select("id")
          .maybeSingle()
      : await db
          .from("rooms")
          .insert({
            ...values,
            complex_id: input.data.complex,
            organizational_unit_id: unit.id,
          })
          .select("id")
          .single();
  } else if (kind === "servidores") {
    const input = z
      .object({ room: nullableUuid, department: requiredText(180) })
      .safeParse({
        room: formValue(form, "room"),
        department: form.get("department"),
      });
    if (!input.success) return { error: "Informe a lotação." };
    const values = {
      full_name: name,
      active,
      room_id: input.data.room,
      department_label: input.data.department,
    };
    result = id
      ? await db
          .from("employees")
          .update(values)
          .eq("organizational_unit_id", unit.id)
          .eq("id", id)
          .select("id")
          .maybeSingle()
      : await db
          .from("employees")
          .insert({ ...values, organizational_unit_id: unit.id })
          .select("id")
          .single();
  } else return { error: "Cadastro inválido." };

  if (result.error || !result.data)
    return { error: mutationMessage(result.error?.code) };
  revalidatePath("/" + kind);
  if (!id) redirect(`/${kind}/${result.data.id}`);
  return { success: "Cadastro atualizado." };
}

export async function setUserActive(
  id: string,
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const { db, unit } = await requireAdmin();
  if (!uuid.safeParse(id).success) return { error: "Vínculo inválido." };
  const { error } = await db.rpc("set_membership_active", {
    unit_id: unit.id,
    membership_id: id,
    enabled: form.get("enabled") === "1",
  });
  if (error) return { error: mutationMessage(error.code) };
  revalidatePath("/administracao/usuarios");
  return { success: "Acesso atualizado." };
}
