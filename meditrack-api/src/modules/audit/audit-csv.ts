import { AuditLog } from '@prisma/client';
import { APP_TIMEZONE } from '../../shared/time';

const HEADER = [
  'Data/hora',
  'Pessoa',
  'E-mail',
  'Papel',
  'Ação',
  'Área',
  'Registro',
  'ID do registro',
  'ID do residente',
  'Resultado',
  'IP',
  'Detalhes',
];

/** Cells starting with these are read as formulas by spreadsheets (CSV injection), so they get a leading quote. */
const FORMULA_START = /^(?:[\t\r]|\s*[=+\-@])/;

export function csvCell(value: string | null | undefined): string {
  let text = value ?? '';
  if (FORMULA_START.test(text)) text = `'${text}`;
  return /[;"\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const formatDate = (d: Date) =>
  d.toLocaleString('pt-BR', { timeZone: APP_TIMEZONE, hour12: false });

/** Semicolon-separated with a BOM: opens correctly in Brazilian Excel (accents and column split). */
export function toCsv(rows: AuditLog[]): string {
  const lines = [HEADER.map(csvCell).join(';')];
  for (const r of rows) {
    lines.push(
      [
        formatDate(r.createdAt),
        r.actorName,
        r.actorEmail,
        r.actorRole,
        r.action,
        r.entity,
        r.entityLabel,
        r.entityId,
        r.residentId,
        r.success ? 'sucesso' : 'falha',
        r.ip,
        r.details ? JSON.stringify(r.details) : '',
      ]
        .map(csvCell)
        .join(';'),
    );
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}
