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

  it('distinguishes unresolved overdue doses from recorded occurrences', async () => {
    const { service, prisma } = setup();
    const scheduledFor = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const event = (id: string, status: string) => ({
      id,
      status,
      scheduledFor,
      residentId: id,
      resident: { id, name: id, initials: 'AB', room: '1' },
      prescription: { drug: 'Medicamento' },
    });
    prisma.doseEvent.findMany
      .mockResolvedValueOnce([
        event('pending', 'pending'),
        event('late', 'late'),
        event('skipped', 'skipped'),
      ])
      .mockResolvedValueOnce([]);
    const result = await service.dashboard();
    expect(result.events.map((e) => e.kind)).toEqual([
      'overdue',
      'late',
      'skipped',
    ]);
    expect(result.alerts.map((a) => a.filter)).toEqual([
      'overdue',
      'done',
      'skipped',
    ]);
    expect(result.alerts.map((a) => a.residentId)).toEqual([
      'pending',
      'late',
      'skipped',
    ]);
  });

  it('falls back to the 7 day window for unknown periods', async () => {
    const { service } = setup();
    const a = await service.summary({ period: 'garbage' });
    const b = await service.summary({ period: '7' });
    expect(a).toEqual(b);
  });
});
