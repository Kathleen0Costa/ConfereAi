"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/action-form";
import {
  asLocalTime,
  formValue,
  localDate,
  nullableUuid,
  optionalText,
  requiredText,
  uuid,
} from "@/lib/domain";
import { mutationMessage } from "@/lib/data";
import { requireAdmin } from "@/lib/supabase/server";

export async function organize(
  session: string,
  operation: "checklist" | "task" | "reminder" | "toggle" | "resolve",
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const { db, unit } = await requireAdmin();
  if (!uuid.safeParse(session).success)
    return { error: "Conferência inválida." };
  const base = { organizational_unit_id: unit.id };
  let result;
  if (operation === "toggle" || operation === "resolve") {
    const id = uuid.safeParse(form.get("id"));
    if (!id.success) return { error: "Registro inválido." };
    const done = form.get("done") === "1";
    if (operation === "toggle") {
      const group = uuid.safeParse(form.get("checklist"));
      if (!group.success) return { error: "Checklist inválido." };
      const parent = await db
        .from("inventory_checklists")
        .select("id")
        .eq("inventory_session_id", session)
        .eq("id", group.data)
        .maybeSingle();
      if (!parent.data) return { error: "Checklist indisponível." };
      result = await db
        .from("inventory_checklist_items")
        .update({ completed: done })
        .eq("id", id.data)
        .eq("checklist_id", group.data)
        .eq("organizational_unit_id", unit.id)
        .select("id")
        .maybeSingle();
    } else
      result = await db
        .from("inventory_reminders")
        .update({ completed_at: done ? new Date().toISOString() : null })
        .eq("id", id.data)
        .eq("inventory_session_id", session)
        .eq("organizational_unit_id", unit.id)
        .select("id")
        .maybeSingle();
  } else {
    const value = z
      .object({
        title: requiredText(180),
        description: optionalText(1500),
        assigned: nullableUuid,
        date: localDate.nullable(),
      })
      .safeParse({
        title: form.get("title"),
        description: formValue(form, "description"),
        assigned: formValue(form, "assigned"),
        date: formValue(form, "due"),
      });
    if (!value.success)
      return { error: "Confira o título, o prazo e o responsável." };
    const { title, description, assigned, date } = value.data;
    const due = date ? asLocalTime(date + "T23:59:59") : null;
    if (operation === "checklist")
      result = await db
        .from("inventory_checklists")
        .insert({ ...base, inventory_session_id: session, title, description })
        .select("id")
        .single();
    else if (operation === "task") {
      const id = uuid.safeParse(form.get("checklist"));
      if (!id.success) return { error: "Checklist inválido." };
      const parent = await db
        .from("inventory_checklists")
        .select("id")
        .eq("inventory_session_id", session)
        .eq("id", id.data)
        .maybeSingle();
      if (!parent.data) return { error: "Checklist indisponível." };
      result = await db
        .from("inventory_checklist_items")
        .insert({
          ...base,
          checklist_id: id.data,
          title,
          description,
          assigned_user_id: assigned,
          due_at: due,
        })
        .select("id")
        .single();
    } else if (operation === "reminder") {
      const priority = z
        .enum(["low", "normal", "high"])
        .safeParse(form.get("priority"));
      if (!priority.success || !due)
        return { error: "Informe o prazo e a prioridade." };
      result = await db
        .from("inventory_reminders")
        .insert({
          ...base,
          inventory_session_id: session,
          title,
          description,
          due_at: due,
          assigned_user_id: assigned,
          priority: priority.data,
        })
        .select("id")
        .single();
    } else return { error: "Operação inválida." };
  }
  if (result.error || !result.data)
    return {
      error: mutationMessage(
        result.error?.code,
        "Não foi possível salvar. Verifique se a conferência está aberta.",
      ),
    };
  revalidatePath(`/inventarios/${session}`);
  revalidatePath("/dashboard");
  return { success: "Organização da conferência atualizada." };
}
