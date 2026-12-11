import ExcelJS from "exceljs";
import {
  conservation,
  destination,
  fileDate,
  identification,
} from "@/lib/domain";
import {
  normalizeHeader,
  officialHeaders,
  unlistedHeaders,
} from "@/features/imports/siad";
import type { Row } from "@/lib/supabase/database.types";

export const officialFilename = (now = new Date()) =>
  "Planilha_de_Inventario___1A___Unidade_Regional___Belo_Horizonte_" +
  fileDate(now) +
  ".xlsx";
const yesNo = (value: boolean | null) =>
  value === null ? null : value ? "SIM" : "NÃO";

export function officialRows(
  snapshot: Row<"inventory_session_assets">[],
  checks: Row<"inventory_checks">[],
  extras: Row<"unlisted_assets">[],
) {
  const saved = new Map(
    checks.map((row) => [row.inventory_session_asset_id, row]),
  );
  return {
    official: snapshot.map((item) => {
      const check = saved.get(item.id);
      return [
        item.responsible_unit_code_snapshot,
        item.asset_number_snapshot,
        item.original_conservation_state_snapshot,
        item.previous_asset_number_snapshot,
        item.description_snapshot,
        item.acquisition_value_snapshot,
        check ? yesNo(check.located) : null,
        check?.conservation_state
          ? conservation[check.conservation_state].toUpperCase()
          : null,
        check?.destination
          ? destination[check.destination].toUpperCase()
          : null,
        check?.identification_type
          ? identification[check.identification_type].toUpperCase()
          : null,
        check ? yesNo(check.requires_reassessment) : null,
        check?.observations ?? null,
      ];
    }),
    unlisted: extras.map((item) => [
      item.found_location,
      yesNo(item.has_identification),
      item.has_identification ? item.asset_number : null,
      item.description,
      conservation[item.conservation_state].toUpperCase(),
      item.observations,
    ]),
  };
}

function fill(
  sheet: ExcelJS.Worksheet,
  headers: readonly string[],
  rows: (string | number | null)[][],
) {
  const header = Array.from(
    { length: Math.min(30, sheet.rowCount) },
    (_, i) => i + 1,
  ).find((row) =>
    headers.every(
      (value, i) =>
        normalizeHeader(sheet.getRow(row).getCell(i + 1).text) ===
        normalizeHeader(value),
    ),
  );
  if (!header)
    throw new Error(
      "O template não contém os cabeçalhos oficiais na ordem esperada.",
    );
  const oldLast = sheet.rowCount;
  const sample = sheet.getRow(header + 1);
  const validations = (
    sheet as ExcelJS.Worksheet & {
      dataValidations: { model: Record<string, ExcelJS.DataValidation> };
    }
  ).dataValidations.model;
  const originalValidations = Object.entries(validations);
  const modelFor = (column: string, row: number) =>
    originalValidations.find(([range]) => {
      const match = /^\$?([A-Z]+)\$?(\d+)(?::\$?([A-Z]+)\$?(\d+))?$/.exec(
        range,
      );
      return (
        match &&
        column >= match[1] &&
        column <= (match[3] || match[1]) &&
        row >= Number(match[2]) &&
        row <= Number(match[4] || match[2])
      );
    })?.[1];

  for (let i = 0; i < Math.max(oldLast - header, rows.length); i++) {
    const row = sheet.getRow(header + 1 + i);
    const overflow = row.number > oldLast;
    if (overflow) row.height = sample.height;
    for (let j = 0; j < headers.length; j++) {
      const cell = row.getCell(j + 1);
      if (overflow) cell.style = structuredClone(sample.getCell(j + 1).style);
      cell.value = rows[i]?.[j] ?? null;
      if (
        i < rows.length &&
        !modelFor(String.fromCharCode(65 + j), row.number)
      ) {
        const validation = modelFor(String.fromCharCode(65 + j), header + 1);
        if (validation) cell.dataValidation = structuredClone(validation);
      }
    }
  }
  if (typeof sheet.autoFilter === "string") {
    const match = /^(\$?[A-Z]+\$?\d+:\$?[A-Z]+\$?)(\d+)$/i.exec(
      sheet.autoFilter,
    );
    if (match && header + rows.length > Number(match[2]))
      sheet.autoFilter = match[1] + (header + rows.length);
  }
}

export async function officialWorkbook(
  template: Buffer | null,
  rows: ReturnType<typeof officialRows>,
) {
  const workbook = new ExcelJS.Workbook();
  if (template) {
    await workbook.xlsx.load(template as unknown as ExcelJS.Buffer);
  } else {
    const sheets = [
      [
        "Listagem SIAD",
        officialHeaders,
        [22, 22, 24, 24, 56, 20, 21, 24, 28, 22, 22, 46],
      ],
      [
        "Bens não constante na Listagem",
        unlistedHeaders,
        [38, 20, 22, 56, 26, 46],
      ],
    ] as const;
    for (const [name, headers, widths] of sheets) {
      const sheet = workbook.addWorksheet(name, {
        views: [{ state: "frozen", ySplit: 1 }],
      });
      sheet.columns = widths.map((width) => ({ width }));
      sheet.addRow([...headers]);
      sheet.getRow(1).height = 36;
      sheet.getRow(1).eachCell((cell) => {
        cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF31445F" },
        };
        cell.alignment = { wrapText: true, vertical: "middle" };
      });
      const sample = sheet.getRow(2);
      headers.forEach((_, i) => {
        sample.getCell(i + 1).alignment = { vertical: "top", wrapText: true };
      });
      sample.getCell(name === "Listagem SIAD" ? 2 : 3).numFmt = "@";
      if (name === "Listagem SIAD") {
        sample.getCell(4).numFmt = "@";
        sample.getCell(6).numFmt = '"R$" #,##0.00';
      }
      sheet.autoFilter = `A1:${String.fromCharCode(64 + headers.length)}1`;
    }
  }
  const [official, unlisted] = workbook.worksheets;
  if (
    workbook.worksheets.length !== 2 ||
    official?.name !== "Listagem SIAD" ||
    unlisted?.name !== "Bens não constante na Listagem"
  ) {
    throw new Error(
      "O template precisa conter as duas abas oficiais na ordem original.",
    );
  }
  fill(official, officialHeaders, rows.official);
  fill(unlisted, unlistedHeaders, rows.unlisted);
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
