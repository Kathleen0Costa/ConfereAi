import ExcelJS from "exceljs";
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  officialFilename,
  officialWorkbook,
} from "@/features/exports/official";
import { officialHeaders, unlistedHeaders } from "@/features/imports/siad";
import { generateReport, safeCsv } from "@/features/exports/reports";

describe("Exportações", () => {
  it("gera uma planilha formatada sem arquivo de modelo e mantém zeros à esquerda", async () => {
    const result = await officialWorkbook(null, {
      official: [["2301701", "000010", "BOM", "000002", "Teste", 42]],
      unlisted: [],
    });
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(result as unknown as ExcelJS.Buffer);
    const [official, unlisted] = workbook.worksheets;
    expect(official.getRow(1).values).toEqual([, ...officialHeaders]);
    expect(unlisted.getRow(1).values).toEqual([, ...unlistedHeaders]);
    expect(official.getCell("B2").value).toBe("000010");
    expect(official.getCell("F2").numFmt).toContain("R$");
    expect(official.getCell("A1").font.bold).toBe(true);
    expect(official.autoFilter).toBe("A1:L2");
  });
  it.skipIf(!process.env.INVENTORY_TEMPLATE_PATH)(
    "preserva a estrutura básica do modelo institucional configurado",
    async () => {
      const template = await readFile(process.env.INVENTORY_TEMPLATE_PATH!);
      const input = new ExcelJS.Workbook();
      await input.xlsx.load(template as unknown as ExcelJS.Buffer);
      const result = await officialWorkbook(template, {
        official: [["2301701", "000010", "BOM", null, "Teste", 42]],
        unlisted: [["Hall", "NÃO", null, "Teste", "REGULAR", null]],
      });
      const output = new ExcelJS.Workbook();
      await output.xlsx.load(result as unknown as ExcelJS.Buffer);
      expect(
        output.worksheets.map((sheet) => [sheet.name, sheet.columnCount]),
      ).toEqual(
        input.worksheets.map((sheet) => [sheet.name, sheet.columnCount]),
      );
      for (const [index, sheet] of input.worksheets.entries()) {
        expect(output.worksheets[index].getRow(1).values).toEqual(
          sheet.getRow(1).values,
        );
        expect(output.worksheets[index].autoFilter).toEqual(sheet.autoFilter);
      }
      expect(
        (await readFile(process.env.INVENTORY_TEMPLATE_PATH!)).equals(template),
      ).toBe(true);
    },
  );
  it("usa a data de São Paulo", () => {
    expect(officialFilename(new Date("2026-12-04T01:00:00Z"))).toMatch(
      /03-12-2026\.xlsx$/,
    );
  });
  it("estende layout e validações em uma cópia sem modificar o modelo sintético", async () => {
    const model = new ExcelJS.Workbook();
    const a = model.addWorksheet("Listagem SIAD");
    a.addRow(
      officialHeaders.map((value, i) =>
        i === 6 ? "BEM LOCALIZADO\n(Sim/Não)" : value,
      ),
    );
    a.addRow(["OLD", "000001"]);
    a.getColumn(2).width = 22;
    a.getRow(2).height = 34;
    a.getCell("F2").numFmt = "R$ #,##0.00";
    a.getCell("G2").dataValidation = { type: "list", formulae: ['"SIM,NÃO"'] };
    a.getCell("G2").font = { bold: true };
    a.autoFilter = "A1:L2";
    const b = model.addWorksheet("Bens não constante na Listagem");
    b.addRow([...unlistedHeaders]);
    b.addRow(["Anterior"]);
    const template = Buffer.from(await model.xlsx.writeBuffer());
    const original = Buffer.from(template);
    const result = await officialWorkbook(template, {
      official: [
        [
          "2301701",
          "000010",
          "BOM",
          "000002",
          "Mesa",
          42,
          null,
          null,
          null,
          null,
          null,
          null,
        ],
        [
          "2301701",
          "000011",
          "BOM",
          null,
          "Armário",
          12,
          "NÃO",
          null,
          null,
          null,
          null,
          "Não encontrado",
        ],
      ],
      unlisted: [["Hall", "NÃO", null, "Cadeira", "REGULAR", null]],
    });
    expect(template.equals(original)).toBe(true);
    const output = new ExcelJS.Workbook();
    await output.xlsx.load(result as unknown as ExcelJS.Buffer);
    expect(output.worksheets.map((sheet) => sheet.name)).toEqual([
      a.name,
      b.name,
    ]);
    const [first, second] = output.worksheets;
    expect(first.columnCount).toBe(12);
    expect(second.columnCount).toBe(6);
    expect(first.getColumn(2).width).toBe(22);
    expect(first.getRow(3).height).toBe(34);
    expect(first.getCell("G1").value).toBe("BEM LOCALIZADO\n(Sim/Não)");
    expect(first.getCell("B2").value).toBe("000010");
    expect(first.getCell("D2").value).toBe("000002");
    expect(first.getCell("G2").value).toBeNull();
    expect(first.getCell("G3").value).toBe("NÃO");
    expect(first.getCell("G3").dataValidation).toEqual(
      first.getCell("G2").dataValidation,
    );
    expect(first.getCell("G3").font.bold).toBe(true);
    expect(second.getCell("C2").value).toBeNull();
  });
  it("escapa fórmulas em CSV e mantém dados gerenciais no relatório", async () => {
    expect(safeCsv("  =1+2")).toBe("'  =1+2");
    expect(safeCsv("000012")).toBe("000012");
    const report = {
      unit: "Unidade de teste",
      title: "Relatório",
      filters: "Sala",
      now: new Date(),
      headers: [
        "Patrimônio",
        "Descrição",
        "Complexo",
        "Sala",
        "Corresponsável",
      ],
      rows: [["000012", "=1+2", "Complexo", "Sala", "Pessoa de teste"]],
    };
    const csv = await generateReport("csv", report);
    expect(csv.toString()).toContain(
      '"000012";"\'=1+2";"Complexo";"Sala";"Pessoa de teste"',
    );
    const pdf = await generateReport("pdf", report);
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
  });
});
