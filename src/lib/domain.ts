import { z } from "zod";

export const conservation = {
  GOOD: "Bom",
  FAIR: "Regular",
  POOR: "Péssimo",
} as const;
export const destination = {
  IN_USE: "Em uso",
  RECOLLECTION: "Passível de recolhimento",
} as const;
export const identification = {
  PLAQUE: "Plaqueta",
  BARCODE: "Barcode",
} as const;
export const inventoryStatus = {
  draft: "Rascunho",
  active: "Ativa",
  paused: "Pausada",
  completed: "Finalizada",
  archived: "Arquivada",
} as const;
export const unlistedStatus = {
  pending: "Pendente",
  under_review: "Em revisão",
  reconciled: "Conciliado",
  archived: "Arquivado",
} as const;
export const conservationSchema = z.enum(["GOOD", "FAIR", "POOR"]);
export const destinationSchema = z.enum(["IN_USE", "RECOLLECTION"]);
export const identificationSchema = z.enum(["PLAQUE", "BARCODE"]);
export const uuid = z.uuid();
export const nullableUuid = uuid.nullable();
export const patrimony = z
  .string()
  .trim()
  .regex(/^[\p{L}\p{N} ./_-]{1,100}$/u, "Número patrimonial inválido.");
export const requiredText = (max: number) => z.string().trim().min(1).max(max);
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null)
    .nullable();
export const formValue = (form: FormData, name: string) =>
  form.get(name) || null;
export const saoPaulo = "America/Sao_Paulo";
export const brl = (value: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    value,
  );
export const dateTime = (value: string | Date) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: saoPaulo,
  }).format(new Date(value));
export const fileDate = (now = new Date()) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: saoPaulo })
    .format(now)
    .replaceAll("/", "-");
export const localDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const parsed = new Date(value);
    return (
      Number.isFinite(parsed.valueOf()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  });
export function asLocalTime(value: string) {
  return new Date(value + "-03:00").toISOString();
}
export function assetStatus(located: boolean | null, placement: string | null) {
  if (located === false) return { label: "Não localizado", color: "red" };
  if (located === null) return { label: "Pendente", color: "sand" };
  if (placement === "RECOLLECTION")
    return { label: "Passível de recolhimento", color: "lavender" };
  return { label: "Localizado", color: "green" };
}
