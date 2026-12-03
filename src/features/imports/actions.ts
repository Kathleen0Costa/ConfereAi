"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { maxBytes, readSiad } from "./siad";
import { requireAdmin } from "@/lib/supabase/server";
import { uuid } from "@/lib/domain";
import { dataOrThrow, mutationMessage } from "@/lib/data";

export async function processSiad(form: FormData) {
  const { db, unit } = await requireAdmin();
  const file = form.get("file");
  const permittedTypes = [
    "",
    "text/csv",
    "text/plain",
    "application/csv",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/octet-stream",
  ];
  if (
    !(file instanceof File) ||
    !file.size ||
    file.size > maxBytes ||
    file.name.length > 255 ||
    !permittedTypes.includes(file.type)
  )
    return { error: "Selecione um arquivo CSV ou XLSX de até 4 MB." };
  const commit = form.get("commit") === "yes";
  const limit = await db.rpc("consume_operation_limit", {
    unit_id: unit.id,
    operation: "import",
  });
  if (!limit.data)
    return {
      error:
        "Limite de importações atingido. Aguarde um minuto e tente novamente.",
    };
  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const hash = createHash("sha256").update(bytes).digest("hex");
    const parsed = await readSiad(bytes, file.name);
    if (!commit) {
      const comparison = dataOrThrow(
        await db.rpc("preview_siad", {
          unit_id: unit.id,
          records: parsed.records,
        }),
      ) as {
        inserted: number;
        updated: number;
        skipped: number;
        rows: {
          asset_number: string;
          description: string;
          original_conservation_state: string | null;
          acquisition_value: number;
          is_new: boolean;
          changed: string[];
        }[];
      };
      return {
        preview: {
          hash,
          total: parsed.records.length,
          resultRows: parsed.resultRows,
          invalidResults: parsed.invalidResults,
          invalid: parsed.errors.length,
          errors: parsed.errors.slice(0, 50),
          ...comparison,
          rows: comparison.rows.map((row) => ({
            ...row,
            change: row.is_new
              ? "Novo"
              : row.changed.length
                ? row.changed.join(", ")
                : "Sem alteração",
          })),
        },
      };
    }
    if (form.get("hash") !== hash)
      return { error: "Abra a prévia do mesmo arquivo antes de confirmar." };
    if (!parsed.records.length)
      return { error: "Nenhuma linha oficial válida foi identificada." };
    const option = form.get("results");
    if (parsed.resultRows && option !== "include" && option !== "ignore")
      return { error: "Confirme o tratamento dos resultados de conferência." };
    const chosen =
      option === "include" ? uuid.safeParse(form.get("session")) : null;
    if (chosen && (!chosen.success || parsed.invalidResults))
      return {
        error:
          "Selecione uma conferência ativa e corrija resultados inconsistentes antes de incluí-los.",
      };
    const digest = chosen?.success
      ? createHash("sha256").update(hash).update(chosen.data).digest("hex")
      : hash;
    const result = await db.rpc("import_siad", {
      unit_id: unit.id,
      file_name: file.name,
      digest,
      records: parsed.records.map(({ resultError, ...row }) => ({
        ...row,
        result: resultError ? null : row.result,
      })),
      errors: parsed.errors,
      result_session: chosen?.success ? chosen.data : null,
    });
    if (result.error || !result.data)
      return {
        error: mutationMessage(
          result.error?.code,
          "A importação foi revertida. Confira os registros oficiais e se os resultados já foram conferidos ou estão fora do snapshot.",
        ),
      };
    revalidatePath("/importacoes");
    revalidatePath("/patrimonio");
    revalidatePath("/dashboard");
    revalidatePath("/inventarios");
    return { summary: result.data };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return {
      error:
        /^(Selecione|Arquivo|CSV|Confira|Não encontrei|O arquivo|O XLSX|Remova)/.test(
          message,
        )
          ? message
          : "Não foi possível ler o arquivo. Confira a estrutura e a codificação.",
    };
  }
}
