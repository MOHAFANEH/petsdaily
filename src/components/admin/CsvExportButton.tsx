"use client";

import { AdminButton } from "@/components/admin/AdminUI";

function toCsv(rows: Record<string, string | number>[]): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const escape = (value: string | number) => {
    const str = String(value);
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(headers.map((header) => escape(row[header])).join(","));
  }
  return lines.join("\n");
}

export function CsvExportButton({
  rows,
  filename,
  label = "Export CSV",
}: {
  rows: Record<string, string | number>[];
  filename: string;
  label?: string;
}) {
  const handleClick = () => {
    const csv = toCsv(rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminButton type="button" variant="secondary" onClick={handleClick} disabled={rows.length === 0}>
      {label}
    </AdminButton>
  );
}
