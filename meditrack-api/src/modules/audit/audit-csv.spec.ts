import { AuditLog } from '@prisma/client';
import { csvCell, toCsv } from './audit-csv';

const row = (over: Partial<AuditLog> = {}): AuditLog => ({
  id: '1',
  createdAt: new Date('2026-11-29T15:00:00Z'),
  actorId: 'u1',
  actorEmail: 'a@x.com',
  actorName: 'Ana',
  actorRole: 'ADMIN',
  action: 'resident.update',
  entity: 'Resident',
  entityId: 'r1',
  entityLabel: 'Maria',
  residentId: 'r1',
  success: true,
  ip: null,
  details: { fields: ['room'] },
  ...over,
});

describe('csvCell', () => {
  it('quotes separators, quotes and line breaks', () => {
    expect(csvCell('a;b')).toBe('"a;b"');
    expect(csvCell('diz "oi"')).toBe('"diz ""oi"""');
    expect(csvCell('l1\nl2')).toBe('"l1\nl2"');
    expect(csvCell(null)).toBe('');
  });

  it('neutralises spreadsheet formulas (CSV injection)', () => {
    for (const evil of ['=1+1', '+cmd', '-2', '@SUM(A1)', '  =1+1', '\t+cmd'])
      expect(csvCell(evil)).toBe(`'${evil}`);
  });
});

describe('toCsv', () => {
  it('starts with a BOM and a header, one line per row, dates in São Paulo time', () => {
    const csv = toCsv([
      row(),
      row({ success: false, entityLabel: '=HYPERLINK("x")' }),
    ]);
    const lines = csv.split('\r\n');
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(lines[0]).toContain('Data/hora;Pessoa');
    expect(lines[1]).toContain(
      '29/11/2026, 12:00:00;Ana;a@x.com;ADMIN;resident.update',
    );
    expect(lines[1]).toContain('sucesso');
    expect(lines[2]).toContain('falha');
    expect(lines[2]).toContain(`"'=HYPERLINK(""x"")"`);
    expect(lines).toHaveLength(4); // header + 2 rows + trailing empty
  });
});
