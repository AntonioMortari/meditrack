import {
  addDays,
  dayRange,
  isValidDateString,
  weekdayOf,
  zonedDateString,
  zonedTimeToUtc,
} from './time';

const SP = 'America/Sao_Paulo';

describe('time helpers', () => {
  it('converts wall-clock time in São Paulo (UTC-3) to UTC', () => {
    expect(zonedTimeToUtc('2026-11-29', '08:00', SP).toISOString()).toBe(
      '2026-11-29T11:00:00.000Z',
    );
    expect(zonedTimeToUtc('2026-11-29', '23:30', SP).toISOString()).toBe(
      '2026-11-30T02:30:00.000Z',
    );
  });

  it('knows which calendar day an instant belongs to in the zone', () => {
    // 01:00Z is still the previous evening in São Paulo.
    expect(zonedDateString(new Date('2026-11-30T01:00:00Z'), SP)).toBe(
      '2026-11-29',
    );
    expect(zonedDateString(new Date('2026-11-30T03:00:00Z'), SP)).toBe(
      '2026-11-30',
    );
  });

  it('builds a 24h day range', () => {
    const { start, end } = dayRange('2026-11-29', SP);
    expect(start.toISOString()).toBe('2026-11-29T03:00:00.000Z');
    expect(end.toISOString()).toBe('2026-11-30T03:00:00.000Z');
  });

  it('handles zones with DST (America/New_York spring forward)', () => {
    // 2026-03-08 02:00 does not exist in New York; the day starts at -05:00 and ends at -04:00.
    const { start, end } = dayRange('2026-03-08', 'America/New_York');
    expect(start.toISOString()).toBe('2026-03-08T05:00:00.000Z');
    expect(end.toISOString()).toBe('2026-03-09T04:00:00.000Z');
  });

  it('adds days across month/year boundaries and finds weekdays', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(weekdayOf('2026-11-29')).toBe(0); // Sunday
  });

  it('validates calendar dates', () => {
    expect(isValidDateString('2026-02-28')).toBe(true);
    expect(isValidDateString('2026-02-30')).toBe(false);
    expect(isValidDateString('29/11/2026')).toBe(false);
  });
});
