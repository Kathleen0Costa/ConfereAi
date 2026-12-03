import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";
import ExcelJS from "exceljs";
import Papa from "papaparse";
import { brl, dateTime } from "@/lib/domain";

export type ReportRow = (string | number | null)[];
export type Report = {
  unit: string;
  title: string;
  year?: number;
  filters: string;
  headers: string[];
  rows: ReportRow[];
  total?: number;
  landscape?: boolean;
  now: Date;
};
export const formatTypes = {
  csv: "text/csv; charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
} as const;
export const safeCsv = (value: string | number | null) =>
  typeof value === "string" && /^(?:\s*[=+\-@＝＋－＠]|[\t\r\n])/.test(value)
    ? "'" + value
    : value;

const styles = StyleSheet.create({
  page: {
    padding: 30,
    paddingBottom: 45,
    fontSize: 9,
    fontFamily: "Helvetica",
    color: "#252832",
  },
  title: {
    fontSize: 18,
    marginTop: 4,
    marginBottom: 7,
    fontFamily: "Helvetica-Bold",
  },
  meta: { marginBottom: 4, color: "#4b5563" },
  footer: {
    position: "absolute",
    bottom: 20,
    left: 30,
    right: 30,
    fontSize: 8,
    color: "#4b5563",
    textAlign: "right",
  },
  columns: {
    display: "flex",
    flexDirection: "row",
    gap: 4,
    padding: 4,
    backgroundColor: "#eee7ee",
    marginTop: 6,
  },
  col: { flex: 1, fontFamily: "Helvetica-Bold" },
  row: {
    display: "flex",
    flexDirection: "row",
    gap: 4,
    padding: 4,
    borderBottom: "0.5pt solid #dddddd",
  },
  cell: { flex: 1, lineHeight: 1.3 },
  summary: { marginTop: 10, fontFamily: "Helvetica-Bold" },
});

export async function generateReport(
  format: keyof typeof formatTypes,
  report: Report,
) {
  if (format === "csv")
    return Buffer.from(
      "\uFEFF" +
        Papa.unparse(
          [report.headers, ...report.rows.map((row) => row.map(safeCsv))],
          { delimiter: ";", quotes: true },
        ),
      "utf8",
    );
  if (format === "xlsx") {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Relatório", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    sheet.addRow(report.headers);
    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFEFE6EF" },
    };
    report.headers.forEach((header, i) => {
      sheet.getColumn(i + 1).width =
        header === "Descrição" ? 55 : Math.max(17, header.length + 2);
    });
    sheet.addRows(report.rows);
    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: report.headers.length },
    };
    return Buffer.from(await workbook.xlsx.writeBuffer());
  }
  return renderToBuffer(
    <Document title={report.title} author="ConfereAI">
      <Page
        size="A4"
        orientation={
          report.landscape || report.headers.length > 6
            ? "landscape"
            : "portrait"
        }
        style={styles.page}
        wrap
      >
        <Text>{report.unit}</Text>
        <Text style={styles.title}>{report.title}</Text>
        <Text style={styles.meta}>
          {dateTime(report.now)}
          {report.year ? ` · Exercício ${report.year}` : ""} ·{" "}
          {report.rows.length} registro(s)
        </Text>
        <Text style={styles.meta}>
          Filtros aplicados · {report.filters || "Todos os registros"}
        </Text>
        <View style={styles.columns} fixed>
          {report.headers.map((header, i) => (
            <Text
              key={i}
              style={[styles.col, { flex: header === "Descrição" ? 2.2 : 1 }]}
            >
              {header}
            </Text>
          ))}
        </View>
        {report.rows.map((row, i) => (
          <View key={i} style={styles.row}>
            {row.map((value, j) => (
              <Text
                key={j}
                style={[
                  styles.cell,
                  { flex: report.headers[j] === "Descrição" ? 2.2 : 1 },
                ]}
              >
                {value ?? "—"}
              </Text>
            ))}
          </View>
        ))}
        {report.total !== undefined && (
          <Text style={styles.summary}>
            Valor patrimonial · {brl(report.total)}
          </Text>
        )}
        <Text
          fixed
          style={styles.footer}
          render={({ pageNumber, totalPages }) =>
            `ConfereAI  ·  ${pageNumber}/${totalPages}`
          }
        />
      </Page>
    </Document>,
  );
}
