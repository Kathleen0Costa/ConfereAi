import { readFile } from "node:fs/promises";
import { z } from "zod";
import { authorization } from "@/lib/supabase/server";
import { allPages, dataOrThrow } from "@/lib/data";
import {
  assetStatus,
  conservation,
  dateTime,
  destination,
  fileDate,
  identification,
  uuid,
} from "@/lib/domain";
import { assetQuery, filtersSchema } from "@/features/assets/queries";
import {
  officialFilename,
  officialRows,
  officialWorkbook,
} from "@/features/exports/official";
import {
  formatTypes,
  generateReport,
  type ReportRow,
} from "@/features/exports/reports";
import { unlistedQuery } from "@/features/unlisted/queries";
import { checkZip, maxBytes } from "@/features/imports/siad";
import type { Json, Row } from "@/lib/supabase/database.types";

const options = z.object({
  kind: z
    .enum(["assets", "official", "inventory", "unlisted"])
    .default("assets"),
  format: z.enum(["xlsx", "csv", "pdf"]).default("xlsx"),
  session: uuid.optional(),
  report: z
    .enum([
      "all",
      "located",
      "missing",
      "pending",
      "recollection",
      "reassessment",
      "unidentified",
      "progress",
    ])
    .default("all"),
  ids: z
    .string()
    .max(1000)
    .transform((text) => text.split(","))
    .pipe(z.array(uuid).max(25))
    .optional(),
});
const titles = {
  all: "Relatório geral de patrimônio",
  located: "Bens localizados",
  missing: "Bens não localizados",
  pending: "Bens pendentes",
  recollection: "Bens passíveis de recolhimento",
  reassessment: "Bens que necessitam de reavaliação",
  unidentified: "Bens sem identificação",
  progress: "Progresso da conferência",
};
const headers = [
  "Patrimônio",
  "Descrição",
  "Complexo",
  "Sala",
  "Corresponsável",
  "Conservação atual",
  "Destinação",
  "Última conferência",
  "Situação",
  "Observações",
  "Valor (R$)",
];

export async function GET(request: Request) {
  return exportDocument(request);
}

export async function POST(request: Request) {
  if (new URL(request.url).searchParams.get("kind") !== "official")
    return new Response("Operação inválida.", { status: 400 });
  return exportDocument(request);
}

async function exportDocument(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site")
    return new Response("Acesso negado.", { status: 403 });
  const auth = await authorization();
  if (!auth) return new Response("Acesso negado.", { status: 401 });
  const { db, unit } = auth;
  const raw = Object.fromEntries(new URL(request.url).searchParams);
  const parsed = options.safeParse(raw);
  if (!parsed.success)
    return new Response("Parâmetros de exportação inválidos.", { status: 400 });
  const { kind, format, session, ids, report } = parsed.data;
  const now = new Date();
  const filters = filtersSchema.parse(raw);
  const activeFilters = Object.fromEntries(
    Object.entries(filters).filter(
      ([key, value]) =>
        value !== undefined &&
        value !== "" &&
        !["page", "sort", "order", "scan"].includes(key),
    ),
  );
  if ((kind === "official" || kind === "inventory") && !session)
    return new Response("Selecione uma conferência.", { status: 400 });
  const limit = await db.rpc("consume_operation_limit", {
    unit_id: unit.id,
    operation: "export",
  });
  if (limit.error)
    return new Response(
      "Não foi possível verificar a permissão de exportação.",
      { status: 500 },
    );
  if (!limit.data)
    return new Response(
      "Limite de exportações atingido. Tente novamente em um minuto.",
      { status: 429 },
    );

  try {
    const sessionRow = session
      ? await db
          .from("inventory_sessions")
          .select("id,title,reference_year,status")
          .eq("organizational_unit_id", unit.id)
          .eq("id", session)
          .maybeSingle()
      : null;
    if (session && !sessionRow?.data)
      return new Response("Conferência indisponível.", { status: 404 });
    const year = sessionRow?.data?.reference_year;
    let filename = `ConfereAI_${kind}_${fileDate(now)}.${format}`;
    let bytes: Buffer;
    let pending: number | undefined;
    let contentType: string = formatTypes[format];
    if (kind === "official") {
      if (sessionRow?.data?.status === "draft")
        return new Response("Inicie a conferência para gerar a planilha.", {
          status: 409,
        });
      let template: Buffer | null = null;
      if (request.method === "POST") {
        const length = Number(request.headers.get("content-length"));
        if (!length || length > maxBytes + 16384)
          return new Response("Selecione um modelo XLSX de até 4 MB.", {
            status: 413,
          });
        try {
          const file = (await request.formData()).get("template");
          if (
            !(file instanceof File) ||
            !/\.xlsx$/i.test(file.name) ||
            !file.size ||
            file.size > maxBytes
          )
            throw new Error();
          template = Buffer.from(await file.arrayBuffer());
          checkZip(template);
        } catch {
          return new Response("Selecione um modelo XLSX válido de até 4 MB.", {
            status: 400,
          });
        }
      } else if (raw.layout !== "padrao") {
        const templatePath = process.env.INVENTORY_TEMPLATE_PATH?.trim();
        template = templatePath
          ? await readFile(templatePath).catch(() => null)
          : null;
        if (!template)
          return new Response(
            "Modelo indisponível neste servidor. Volte aos relatórios para anexar o XLSX ou baixar a planilha formatada.",
            { status: 503 },
          );
      }
      const { snapshot, checks, extras } = dataOrThrow(
        await db.rpc("official_export_rows", {
          unit_id: unit.id,
          session_id: session!,
        }),
      ) as {
        snapshot: Row<"inventory_session_assets">[];
        checks: Row<"inventory_checks">[];
        extras: Row<"unlisted_assets">[];
      };
      pending = snapshot.length - checks.length;
      try {
        bytes = await officialWorkbook(
          template,
          officialRows(snapshot, checks, extras),
        );
      } catch {
        return new Response(
          "O modelo não pôde ser preenchido. Confira as duas abas e os cabeçalhos da planilha oficial ou use a opção de planilha formatada.",
          { status: 422 },
        );
      }
      filename = officialFilename(now);
      contentType = formatTypes.xlsx;
    } else {
      let reportRows: ReportRow[];
      let columns = headers;
      let total: number | undefined;
      let title = titles[report];
      if (kind === "assets") {
        title = filters.employee
          ? "Patrimônio por corresponsável"
          : filters.room
            ? "Patrimônio por sala"
            : filters.complex
              ? "Patrimônio por complexo"
              : filters.condition
                ? "Patrimônio por estado de conservação"
                : title;
        const query = await assetQuery(filters, ids);
        const values = await allPages((from, to) => query(from, to));
        reportRows = values.map((row) => [
          row.asset_number,
          row.description,
          row.complex_name,
          row.room_name,
          row.employee_name,
          row.current_conservation_state
            ? conservation[row.current_conservation_state]
            : null,
          row.current_destination ? destination[row.current_destination] : null,
          row.last_verified_at ? dateTime(row.last_verified_at) : null,
          assetStatus(row.last_located, row.current_destination).label,
          row.current_observations,
          row.acquisition_value,
        ]);
        total = values.reduce((sum, row) => sum + row.acquisition_value, 0);
      } else if (kind === "unlisted") {
        title =
          report === "unidentified"
            ? titles.unidentified
            : "Bens fora da listagem";
        const query = await unlistedQuery(
          filters,
          session,
          report === "unidentified",
        );
        const rows = await allPages(query);
        reportRows = rows.map((row) => [
          row.asset_number,
          row.description,
          row.complexes?.name || null,
          row.rooms?.name || null,
          row.employees?.full_name || null,
          conservation[row.conservation_state],
          null,
          null,
          "Fora da listagem",
          row.observations,
          null,
        ]);
      } else if (report === "progress") {
        const totals = dataOrThrow(
          await db.rpc("inventory_totals", { session_id: session! }),
        ) as Record<string, number>;
        columns = ["Indicador", "Quantidade"];
        reportRows = [
          ["Previstos", totals.total],
          ["Conferidos", totals.checked],
          ["Pendentes", totals.total - totals.checked],
          ["Localizados", totals.located],
          ["Não localizados", totals.missing],
          ["Em uso", totals.in_use],
          ["Recolhimento", totals.recollection],
          ["Reavaliação", totals.reassessment],
          ["Fora da listagem", totals.unlisted],
          ["Sem identificação", totals.unidentified],
        ];
      } else {
        const [snapshot, checks] = await Promise.all([
          allPages((from, to) =>
            db
              .from("inventory_session_assets")
              .select("*")
              .eq("inventory_session_id", session!)
              .order("source_order")
              .order("id")
              .range(from, to),
          ),
          allPages((from, to) =>
            db
              .from("inventory_checks")
              .select(
                "*,complexes(name),rooms:rooms!inventory_checks_room_id_complex_id_organizational_unit_id_fkey(name),employees(full_name)",
              )
              .eq("inventory_session_id", session!)
              .order("id")
              .range(from, to),
          ),
        ]);
        const results = new Map(
          checks.map((row) => [row.inventory_session_asset_id, row]),
        );
        columns = [...headers, "Identificação"];
        const rows = snapshot.filter((row) => {
          const check = results.get(row.id);
          if (report === "pending") return !check;
          if (report === "located" || report === "missing")
            return check?.located === (report === "located");
          if (report === "reassessment" || report === "recollection")
            return check?.requires_reassessment === true;
          return true;
        });
        reportRows = rows.map((row) => {
          const check = results.get(row.id);
          return [
            row.asset_number_snapshot,
            row.description_snapshot,
            check?.complexes?.name || null,
            check?.rooms?.name || null,
            check?.employees?.full_name || null,
            check?.conservation_state
              ? conservation[check.conservation_state]
              : null,
            check?.destination ? destination[check.destination] : null,
            check ? dateTime(check.updated_at) : null,
            assetStatus(check?.located ?? null, check?.destination ?? null)
              .label,
            check?.observations ?? null,
            row.acquisition_value_snapshot,
            check?.identification_type
              ? identification[check.identification_type]
              : null,
          ];
        });
        total = rows.reduce(
          (sum, row) => sum + row.acquisition_value_snapshot,
          0,
        );
      }
      const summary = Object.entries(activeFilters).map(([key, value]) => {
        const labels: Record<string, string> = {
          q: "Busca",
          number: "Patrimônio",
          description: "Descrição",
          condition: "Conservação atual",
          original: "Conservação SIAD",
          placement: "Destinação",
          label: "Identificação",
          status: "Situação",
          min: "Valor mínimo",
          max: "Valor máximo",
          since: "A partir de",
          until: "Até",
          year: "Exercício",
          reassess: "Reavaliação",
          noEmployee: "Sem corresponsável",
          noRoom: "Sem sala",
          unidentified: "Sem identificação",
          complex: "Complexo",
          room: "Sala",
          employee: "Corresponsável",
        };
        return `${labels[key] || key} = ${["complex", "room", "employee"].includes(key) ? "selecionado" : value === "1" ? "Sim" : value}`;
      });
      if (ids) summary.push(`${ids.length} bem(ns) selecionado(s)`);
      if (sessionRow?.data) summary.push(sessionRow.data.title);
      if (report !== "all") summary.push(titles[report]);
      bytes = await generateReport(format, {
        unit: unit.name,
        title,
        year,
        filters: summary.join(" · "),
        headers: columns,
        rows: reportRows,
        total,
        now,
        landscape: raw.orientation === "landscape",
      });
    }
    const log = await db.rpc("log_export", {
      unit_id: unit.id,
      session_id: session || null,
      kind,
      format: kind === "official" ? "xlsx" : format,
      file_name: filename,
      filters: { ...activeFilters, report, ids, pending } as Json,
    });
    if (log.error)
      return new Response("Não foi possível registrar a exportação.", {
        status: 500,
      });
    const responseHeaders: Record<string, string> = {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    };
    if (pending !== undefined)
      responseHeaders["X-Inventario-Pendencias"] = String(pending);
    return new Response(new Uint8Array(bytes), { headers: responseHeaders });
  } catch {
    return new Response(
      kind === "official"
        ? "Não foi possível gerar a planilha. Verifique o template oficial."
        : "Não foi possível gerar o relatório.",
      { status: 500 },
    );
  }
}
