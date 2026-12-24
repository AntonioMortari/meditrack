import type { ReportsSummary } from "./types";

function cell(value: string | number): string {
  let text = String(value);
  if (/^[\s]*[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** CSV for Brazilian spreadsheets; filter context travels with each row. */
export function reportCsv(
  rows: ReportsSummary["residents"],
  filters: { period: string; resident: string; drug: string },
): string {
  const header = [
    "Período",
    "Filtro residente",
    "Filtro medicamento",
    "Residente",
    "Quarto",
    "Finalizadas",
    "No prazo",
    "Não administradas",
    "Com atraso",
    "Adesão no horário (%)",
  ];
  const body = rows.map((r) => [
    filters.period,
    filters.resident,
    filters.drug,
    r.name,
    r.room,
    r.programmed,
    r.confirmed,
    r.skipped,
    r.delayed,
    r.rate,
  ]);
  return "\uFEFF" + [header, ...body].map((row) => row.map(cell).join(";")).join("\r\n") + "\r\n";
}
