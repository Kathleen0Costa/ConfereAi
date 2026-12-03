import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { officialHeaders, parseMoney, readSiad } from "@/features/imports/siad";

describe("Importação SIAD", () => {
  const row = [
    "2301701",
    "000123",
    "ORIGINAL",
    "000004",
    "Mesa, madeira",
    "R$ 1.234,56",
    "SIM",
    "REGULAR",
    "EM USO",
    "BARCODE",
    "NÃO",
    "Observação",
  ];
  it.each([";", ","])(
    "lê UTF-8, BOM, aspas e delimitador %s",
    async (delimiter) => {
      const csv = [officialHeaders, row]
        .map((values) => values.map((value) => `"${value}"`).join(delimiter))
        .join("\n");
      const result = await readSiad(Buffer.from("\uFEFF" + csv), "siad.csv");
      expect(result.errors).toHaveLength(0);
      expect(result.resultRows).toBe(1);
      expect(result.records[0]).toMatchObject({
        asset_number: "000123",
        previous_asset_number: "000004",
        original_conservation_state: "ORIGINAL",
        description: "Mesa, madeira",
        acquisition_value: "1234.56",
        result: { conservation_state: "FAIR", destination: "IN_USE" },
      });
    },
  );
  it("identifica números duplicados e conserva o dado oficial com resultado irregular", async () => {
    const rows = [
      officialHeaders,
      row,
      [...row.slice(0, 7), "INVÁLIDO", ...row.slice(8)].map((value, i) =>
        i === 1 ? "000124" : value,
      ),
      row,
    ];
    const result = await readSiad(
      Buffer.from(rows.map((values) => values.join(";")).join("\n")),
      "siad.csv",
    );
    expect(result.errors).toEqual([
      { line: 4, message: "Número patrimonial duplicado no arquivo." },
    ]);
    expect(result.invalidResults).toBe(1);
    expect(result.records).toHaveLength(2);
  });
  it("recusa cabeçalhos inválidos e moeda fora do formato", async () => {
    await expect(readSiad(Buffer.from("A;B\nx;y"), "siad.csv")).rejects.toThrow(
      "cabeçalhos",
    );
    expect(() => parseMoney("1.22.32")).toThrow();
    expect(parseMoney("R$ 0,7")).toBe("0.70");
    expect(parseMoney("15.000")).toBe("15000.00");
  });
  it("lê XLSX com máscara de zeros e recusa fórmulas", async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Listagem SIAD");
    sheet.addRow([...officialHeaders]);
    sheet.addRow([2301701, 123, "BOM", "000004", "Mesa", 1234.56]);
    sheet.getCell("B2").numFmt = "000000";
    const valid = await readSiad(
      Buffer.from(await workbook.xlsx.writeBuffer()),
      "siad.xlsx",
    );
    expect(valid.records[0]).toMatchObject({
      asset_number: "000123",
      previous_asset_number: "000004",
      acquisition_value: "1234.56",
    });
    sheet.getCell("F2").value = { formula: "1+1", result: 2 };
    await expect(
      readSiad(Buffer.from(await workbook.xlsx.writeBuffer()), "siad.xlsx"),
    ).rejects.toThrow("Remova as fórmulas");
  });
});
