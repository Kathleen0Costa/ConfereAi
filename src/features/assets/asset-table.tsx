"use client";

import Link from "next/link";
import { useState } from "react";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { Button } from "@/components/ui/button";

export type AssetTableRow = {
  id: string;
  number: string;
  description: string;
  location: string;
  responsible: string;
  status: string;
  color: string;
  value: string;
};
const column = createColumnHelper<AssetTableRow>();
const columns = [
  column.accessor("number", {
    header: "Patrimônio",
    cell: ({ row, getValue }) => (
      <Link href={`/patrimonio/${row.original.id}`}>{getValue()}</Link>
    ),
  }),
  column.accessor("description", { header: "Descrição" }),
  column.accessor("location", { header: "Localização" }),
  column.accessor("responsible", { header: "Corresponsável" }),
  column.accessor("status", {
    header: "Situação",
    cell: ({ row, getValue }) => (
      <span className="badge" data-color={row.original.color}>
        {getValue()}
      </span>
    ),
  }),
  column.accessor("value", { header: "Valor" }),
];

export function AssetTable({
  rows,
  exportUrl,
}: {
  rows: AssetTableRow[];
  exportUrl: string;
}) {
  const [selection, setSelection] = useState<Record<string, boolean>>({});
  // TanStack Table owns row selection and rendering for this page.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: rows,
    columns,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    state: { rowSelection: selection },
    onRowSelectionChange: setSelection,
  });
  const selected = table.getSelectedRowModel().rows.map(({ id }) => id);
  return (
    <div className="stack">
      {selected.length > 0 && (
        <div className="actions">
          <span>{selected.length} selecionado(s)</span>
          {["csv", "xlsx", "pdf"].map((format) => (
            <Button key={format} asChild variant="outline">
              <a
                href={`${exportUrl}&format=${format}&ids=${selected.join(",")}`}
              >
                Exportar {format.toUpperCase()}
              </a>
            </Button>
          ))}
        </div>
      )}
      <div className="table-scroll">
        <table>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                <th>
                  <input
                    type="checkbox"
                    aria-label="Selecionar todos desta página"
                    checked={table.getIsAllRowsSelected()}
                    onChange={table.getToggleAllRowsSelectedHandler()}
                  />
                </th>
                {group.headers.map((header) => (
                  <th scope="col" key={header.id}>
                    {flexRender(
                      header.column.columnDef.header,
                      header.getContext(),
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} data-color={row.original.color}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Selecionar ${row.original.number}`}
                    checked={row.getIsSelected()}
                    onChange={row.getToggleSelectedHandler()}
                  />
                </td>
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
