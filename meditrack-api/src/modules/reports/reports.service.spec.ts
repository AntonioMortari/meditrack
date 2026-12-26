import { ReportsService } from './reports.service';

describe('ReportsService', () => {
  afterEach(() => jest.useRealTimers());
  const setup = () => {
    const prisma = {
      doseEvent: { findMany: jest.fn().mockResolvedValue([]) },
    } as any;
    return { prisma, service: new ReportsService(prisma) };
  };

  it('builds the dashboard from the database on every call', async () => {
    const { service, prisma } = setup();
    expect(await service.dashboard()).toHaveProperty('stats');
    const calls = prisma.doseEvent.findMany.mock.calls.length;
    await service.dashboard();
    expect(prisma.doseEvent.findMany.mock.calls.length).toBe(calls * 2);
  });

  it('falls back to the 7 day window for unknown periods', async () => {
    const { service } = setup();
    const a = await service.summary({ period: 'garbage' });
    const b = await service.summary({ period: '7' });
    expect(a).toEqual(b);
  });

  it('uses the institution calendar and excludes future days from monthly reports', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-01T02:00:00Z'));
    const { service, prisma } = setup();
    prisma.doseEvent.findMany
      .mockResolvedValueOnce([
        {
          status: 'confirmed',
          scheduledFor: new Date('2026-12-01T01:30:00Z'),
          resident: { id: 'r1', name: 'Ana', initials: 'A', room: '1' },
        },
      ])
      .mockResolvedValueOnce([]);
    const report = await service.summary({ period: 'month' });
    expect(report.periodDays).toBe(30);
    expect(
      prisma.doseEvent.findMany.mock.calls[0][0].where.scheduledFor,
    ).toEqual({
      gte: new Date('2026-11-01T03:00:00Z'),
      lt: new Date('2026-12-01T03:00:00Z'),
    });
    expect(report.dailyAdhesion.at(-1)).toEqual({
      day: 'Seg',
      date: '2026-11-30',
      value: 100,
    });
  });
});
