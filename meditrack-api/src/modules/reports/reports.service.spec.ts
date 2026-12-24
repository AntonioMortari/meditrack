import { ReportsService } from './reports.service';

describe('ReportsService', () => {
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

  it('reports whether the previous period contains finalized doses', async () => {
    const { service, prisma } = setup();
    prisma.doseEvent.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ status: 'late' }, { status: 'confirmed' }]);
    expect(
      (await service.summary({ period: '7' })).kpis.previousProgrammed,
    ).toBe(2);
  });
});
