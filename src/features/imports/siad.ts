import Papa from "papaparse";
import ExcelJS from "exceljs";
import { z } from "zod";
import { patrimony } from "@/lib/domain";

export const officialHeaders = [
  "Código Unidade Responsável",
  "Número Patrimônio",
  "Estado Conservação Bem",
  "Número Patrimonial Anterior",
  "Descrição do Bem",
  "Valor Bem",
  "BEM LOCALIZADO (Sim/Não)",
  "Estado de Conservação Bem",
  "Destinação do Bem",
  "Identificação do bem",
  "Necessita de Reavaliação",
  "Observações",
] as const;
export const unlistedHeaders = [
  "Localização onde o bem se encontra",
  "Possui identificação",
  "Número do Patrimônio",
  "Descrição do Bem",
  "Estado de Conservação Bem",
  "Observações",
] as const;

export const normalizeHeader = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
export const maxBytes = 4 * 1024 * 1024;
const maxRows = 15000;

export function parseMoney(value: string) {
  let text = value.trim().replace(/^R\$[\s\u00a0]*/i, "");
  if (/^(?:\d{1,3}(?:\.\d{3})+|\d+),\d{1,2}$/.test(text))
    text = text.replaceAll(".", "").replace(",", ".");
  else if (/^\d{1,3}(?:\.\d{3})+$/.test(text)) text = text.replaceAll(".", "");
  if (!/^\d{1,14}(?:\.\d{1,2})?$/.test(text))
    throw new Error("Valor patrimonial inválido.");
  const [integer, cents = ""] = text.split(".");
  return integer.replace(/^0+(?=\d)/, "") + "." + cents.padEnd(2, "0");
}

function checkResult(values: string[]) {
  if (!values.some(Boolean)) return null;
  const [located, state, placement, label, reassessment, observations] = values;
  const yes = normalizeHeader(located);
  if (yes !== "SIM" && yes !== "NAO")
    throw new Error("Resultado com localização inválida.");
  if (yes === "NAO") {
    if ([state, placement, label, reassessment].some(Boolean))
      throw new Error(
        "Bem não localizado contém dados de conferência incompatíveis.",
      );
    return {
      located: false,
      conservation_state: null,
      destination: null,
      identification_type: null,
      observations: observations || null,
    };
  }
  const condition = { BOM: "GOOD", REGULAR: "FAIR", PESSIMO: "POOR" }[
    normalizeHeader(state)
  ];
  const end = { EMUSO: "IN_USE", PASSIVELDERECOLHIMENTO: "RECOLLECTION" }[
    normalizeHeader(placement)
  ];
  const id = { PLAQUETA: "PLAQUE", BARCODE: "BARCODE" }[normalizeHeader(label)];
  if (
    !condition ||
    !end ||
    !id ||
    (reassessment &&
      normalizeHeader(reassessment) !==
        (end === "RECOLLECTION" ? "SIM" : "NAO"))
  ) {
    throw new Error("Resultado de conferência incompleto ou inconsistente.");
  }
  return {
    located: true,
    conservation_state: condition,
    destination: end,
    identification_type: id,
    observations: observations || null,
  };
}

const officialRow = z.object({
  responsible_unit_code: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[0-9]+$/),
  asset_number: patrimony,
  previous_asset_number: patrimony
    .or(z.literal(""))
    .transform((value) => value || null),
  original_conservation_state: z
    .string()
    .max(120)
    .transform((value) => value || null),
  description: z.string().min(1).max(10000),
});

export function parseRows(matrix: string[][]) {
  const expected = officialHeaders.map(normalizeHeader);
  const head = matrix.findIndex(
    (row, index) =>
      index < 30 && row.some((value) => normalizeHeader(value) === expected[1]),
  );
  if (head < 0)
    throw new Error("Não encontrei os cabeçalhos da aba Listagem SIAD.");
  const headers = matrix[head].map(normalizeHeader);
  const positions = expected.map((name) => headers.indexOf(name));
  if (
    positions.slice(0, 6).some((position) => position < 0) ||
    expected.some((name) => headers.filter((item) => item === name).length > 1)
  ) {
    throw new Error(
      "Confira os seis cabeçalhos oficiais e remova cabeçalhos duplicados.",
    );
  }
  if (matrix.length - head - 1 > maxRows)
    throw new Error("O arquivo excede o limite de 15.000 linhas.");
  const seen = new Set<string>();
  const errors: { line: number; message: string }[] = [];
  const records = matrix.slice(head + 1).flatMap((row, i) => {
    if (!row.some((cell) => cell.trim())) return [];
    const line = head + i + 2;
    const [code, number, original, previous, description, value, ...results] =
      positions.map((column) => row[column]?.trim() || "");
    try {
      const official = officialRow.safeParse({
        responsible_unit_code: code,
        asset_number: number,
        original_conservation_state: original,
        previous_asset_number: previous,
        description,
      });
      if (!official.success)
        throw new Error("Dados oficiais ausentes ou inválidos.");
      const acquisition_value = parseMoney(value);
      if (seen.has(number))
        throw new Error("Número patrimonial duplicado no arquivo.");
      let result = null;
      let resultError = false;
      try {
        result = checkResult(results);
      } catch {
        resultError = true;
      }
      seen.add(number);
      return [
        {
          ...official.data,
          acquisition_value,
          source_order: i + 1,
          result,
          resultError,
        },
      ];
    } catch (error) {
      errors.push({
        line,
        message: error instanceof Error ? error.message : "Linha inválida.",
      });
      return [];
    }
  });
  return {
    records,
    errors,
    resultRows: records.filter((record) => record.result || record.resultError)
      .length,
    invalidResults: records.filter((record) => record.resultError).length,
  };
}

export function checkZip(bytes: Buffer) {
  const end = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (
    end < 0 ||
    end + 22 > bytes.length ||
    bytes.readUInt32LE(0) !== 0x04034b50
  )
    throw new Error("Arquivo XLSX inválido.");
  const count = bytes.readUInt16LE(end + 10);
  let cursor = bytes.readUInt32LE(end + 16);
  let total = 0;
  if (count > 300) throw new Error("O XLSX tem entradas demais.");
  for (let i = 0; i < count; i++) {
    if (cursor + 46 > end || bytes.readUInt32LE(cursor) !== 0x02014b50)
      throw new Error("Arquivo XLSX inválido.");
    total += bytes.readUInt32LE(cursor + 24);
    if (total > 40 * 1024 * 1024)
      throw new Error("O XLSX excede o limite descompactado.");
    cursor +=
      46 +
      bytes.readUInt16LE(cursor + 28) +
      bytes.readUInt16LE(cursor + 30) +
      bytes.readUInt16LE(cursor + 32);
  }
}

export async function readSiad(bytes: Buffer, name: string) {
  if (!bytes.length || bytes.length > maxBytes)
    throw new Error("Selecione um CSV ou XLSX de até 4 MB.");
  if (/\.csv$/i.test(name)) {
    const csv = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (csv.includes("\0")) throw new Error("CSV inválido.");
    const result = Papa.parse<string[]>(csv, {
      skipEmptyLines: "greedy",
      dynamicTyping: false,
      delimitersToGuess: [";", ","],
    });
    if (result.errors.length || ![";", ","].includes(result.meta.delimiter))
      throw new Error(
        "CSV inválido. Use UTF-8 e delimitador vírgula ou ponto e vírgula.",
      );
    return parseRows(result.data);
  }
  if (!/\.xlsx$/i.test(name))
    throw new Error("Formato inválido. Use CSV ou XLSX.");
  checkZip(bytes);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(bytes as unknown as ExcelJS.Buffer);
  const sheet = workbook.getWorksheet("Listagem SIAD");
  if (!sheet || sheet.rowCount > maxRows + 30)
    throw new Error(
      "Confira o nome da aba Listagem SIAD e o limite de 15.000 linhas.",
    );
  const rows = Array.from({ length: sheet.rowCount }, (_, i) => {
    const row = sheet.getRow(i + 1);
    return Array.from({ length: 12 }, (_, j) => {
      const cell = row.getCell(j + 1);
      if (cell.type === ExcelJS.ValueType.Formula)
        throw new Error(
          "Remova as fórmulas da aba Listagem SIAD antes de importar.",
        );
      if (typeof cell.value === "number") {
        if ((j === 1 || j === 3) && /^0{2,}$/.test(cell.numFmt || ""))
          return String(cell.value).padStart(cell.numFmt.length, "0");
        if (j === 5) return cell.value.toFixed(2);
      }
      return cell.text;
    });
  });
  return parseRows(rows);
}
