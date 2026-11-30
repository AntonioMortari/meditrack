import {
  confirmationStatus,
  expandPrescription,
  isOverdue,
  isTooEarly,
  isAutoClosed,
  AUTO_CLOSE_REASON,
} from './dose-rules';

const base = {
  status: 'Ativa',
  frequency: '2x ao dia',
  times: ['20:00', '08:00'],
  startDate: new Date('2026-11-01T12:00:00Z'),
  endDate: null,
};

describe('expandPrescription', () => {
  it('expands times (sorted, deduplicated) into São Paulo instants', () => {
    const doses = expandPrescription(
      { ...base, times: ['20:00', '08:00', '08:00'] },
      '2026-11-29',
    );
    expect(doses.map((d) => d.toISOString())).toEqual([
      '2026-11-29T11:00:00.000Z',
      '2026-11-29T23:00:00.000Z',
    ]);
  });

  it('ignores invalid times', () => {
    expect(
      expandPrescription(
        { ...base, times: ['8h', '25:00', '09:30'] },
        '2026-11-29',
      ),
    ).toHaveLength(1);
  });

  it('only generates for active prescriptions', () => {
    expect(
      expandPrescription({ ...base, status: 'Pausada' }, '2026-11-29'),
    ).toEqual([]);
    expect(
      expandPrescription({ ...base, status: 'Encerrada' }, '2026-11-29'),
    ).toEqual([]);
  });

  it('respects start and end dates (inclusive, by calendar day)', () => {
    expect(expandPrescription(base, '2026-10-31')).toEqual([]);
    expect(expandPrescription(base, '2026-11-01')).toHaveLength(2);
    const ended = { ...base, endDate: new Date('2026-11-10T12:00:00Z') };
    expect(expandPrescription(ended, '2026-11-10')).toHaveLength(2);
    expect(expandPrescription(ended, '2026-11-11')).toEqual([]);
  });

  it('never schedules "as needed" prescriptions', () => {
    expect(
      expandPrescription({ ...base, frequency: 'Se necessário' }, '2026-11-29'),
    ).toEqual([]);
  });

  it('weekly prescriptions fall on the weekday of the start date', () => {
    const weekly = {
      ...base,
      frequency: '1x por semana',
      times: ['08:00'],
      startDate: new Date('2026-11-01T12:00:00Z'),
    }; // Sunday
    expect(expandPrescription(weekly, '2026-11-29')).toHaveLength(1); // Sunday
    expect(expandPrescription(weekly, '2026-11-30')).toEqual([]);
  });
});

describe('dose status rules', () => {
  const at = new Date('2026-11-29T11:00:00Z');
  const minutes = (n: number) => new Date(at.getTime() + n * 60_000);

  it('is overdue only when pending and past the 30 minute tolerance', () => {
    expect(isOverdue('pending', at, minutes(30))).toBe(false);
    expect(isOverdue('pending', at, minutes(31))).toBe(true);
    expect(isOverdue('confirmed', at, minutes(120))).toBe(false);
  });

  it('confirms on time or late', () => {
    expect(confirmationStatus(at, minutes(-10))).toBe('confirmed');
    expect(confirmationStatus(at, minutes(30))).toBe('confirmed');
    expect(confirmationStatus(at, minutes(45))).toBe('late');
  });

  it('refuses confirmations more than 60 minutes early', () => {
    expect(isTooEarly(at, minutes(-61))).toBe(true);
    expect(isTooEarly(at, minutes(-60))).toBe(false);
  });
});

describe('isAutoClosed', () => {
  it('only a skipped dose with the system reason and nobody responsible counts as "no record"', () => {
    expect(
      isAutoClosed({
        status: 'skipped',
        skipReason: AUTO_CLOSE_REASON,
        administeredById: null,
      }),
    ).toBe(true);
    expect(
      isAutoClosed({
        status: 'skipped',
        skipReason: 'Residente recusou',
        administeredById: 'u1',
      }),
    ).toBe(false);
    expect(
      isAutoClosed({
        status: 'skipped',
        skipReason: AUTO_CLOSE_REASON,
        administeredById: 'u1',
      }),
    ).toBe(false);
    expect(
      isAutoClosed({
        status: 'pending',
        skipReason: null,
        administeredById: null,
      }),
    ).toBe(false);
  });
});
