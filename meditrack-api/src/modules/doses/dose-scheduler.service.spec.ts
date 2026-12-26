import { AUTO_CLOSE_REASON } from './dose-rules';
import { DoseSchedulerService } from './dose-scheduler.service';

const prescription = (over: Record<string, unknown> = {}) => ({
  id: 'p1',
  residentId: 'r1',
  status: 'Ativa',
  frequency: '2x ao dia',
  times: ['08:00', '20:00'],
  startDate: new Date('2026-11-01T12:00:00Z'),
  endDate: null,
  ...over,
});

function setup(prescriptions: any[]) {
  const prisma = {
    prescription: { findMany: jest.fn().mockResolvedValue(prescriptions) },
    doseEvent: {
      createMany: jest.fn().mockResolvedValue({ count: 2 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    $queryRaw: jest.fn().mockResolvedValue([]),
  } as any;
  prisma.$transaction = jest.fn((fn: (tx: any) => Promise<unknown>) =>
    fn(prisma),
  );
  const residentStatus = {
    refresh: jest.fn().mockResolvedValue(undefined),
  } as any;
  return {
    prisma,
    residentStatus,
    service: new DoseSchedulerService(prisma, residentStatus),
  };
}

describe('DoseSchedulerService', () => {
  it('creates one dose per time with skipDuplicates (idempotent)', async () => {
    const { service, prisma } = setup([prescription()]);
    await service.generateForDate('2026-11-29');
    expect(prisma.doseEvent.createMany).toHaveBeenCalledWith({
      skipDuplicates: true,
      data: [
        {
          prescriptionId: 'p1',
          residentId: 'r1',
          scheduledFor: new Date('2026-11-29T11:00:00Z'),
        },
        {
          prescriptionId: 'p1',
          residentId: 'r1',
          scheduledFor: new Date('2026-11-29T23:00:00Z'),
        },
      ],
    });
  });

  it('does not touch the database when nothing is due', async () => {
    const { service, prisma } = setup([
      prescription({ frequency: 'Se necessário' }),
    ]);
    await expect(service.generateForDate('2026-11-29')).resolves.toBe(0);
    expect(prisma.doseEvent.createMany).not.toHaveBeenCalled();
  });

  it('continues generating other prescriptions if one transaction fails', async () => {
    const { service, prisma } = setup([
      prescription(),
      prescription({ id: 'p2' }),
    ]);
    prisma.$transaction.mockRejectedValueOnce(new Error('lock timeout'));
    expect(await service.generateForDate('2026-11-29')).toBeGreaterThan(0);
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
  });

  it('propagates a targeted generation failure', async () => {
    const { service, prisma } = setup([prescription()]);
    prisma.$transaction.mockRejectedValueOnce(new Error('lock timeout'));
    await expect(service.generateForDate('2026-11-29', 'p1')).rejects.toThrow(
      'lock timeout',
    );
  });

  it('tick generates today and tomorrow, then refreshes resident status', async () => {
    const { service, prisma, residentStatus } = setup([
      prescription({ times: ['08:00'] }),
    ]);
    await service.tick(new Date('2026-11-29T15:00:00Z'));
    const days = prisma.doseEvent.createMany.mock.calls.map((c: any) =>
      c[0].data[0].scheduledFor.toISOString(),
    );
    expect(days).toEqual([
      '2026-11-29T11:00:00.000Z',
      '2026-11-30T11:00:00.000Z',
    ]);
    expect(residentStatus.refresh).toHaveBeenCalledTimes(1);
  });

  it('syncPrescription drops only pending doses from today on, then regenerates', async () => {
    const { service, prisma } = setup([prescription({ times: ['08:00'] })]);
    await service.syncPrescription('p1', new Date('2026-11-29T15:00:00Z'));
    expect(prisma.doseEvent.deleteMany).toHaveBeenCalledWith({
      where: {
        prescriptionId: 'p1',
        status: 'pending',
        scheduledFor: { gte: new Date('2026-11-29T03:00:00Z') },
      },
    });
    expect(prisma.doseEvent.createMany).toHaveBeenCalledTimes(2);
  });

  it('refreshes each affected resident once in stable order', async () => {
    const { service, prisma, residentStatus } = setup([prescription()]);
    const now = new Date('2026-11-29T15:00:00Z');
    await service.syncPrescription('p1', now, prisma, ['r2', 'r1', 'r2']);
    expect(residentStatus.refresh.mock.calls).toEqual([
      ['r1', now, prisma],
      ['r2', now, prisma],
    ]);
  });

  it('a failing tick is logged, not thrown (never crashes the API)', async () => {
    const { service, prisma } = setup([]);
    prisma.prescription.findMany.mockRejectedValue(new Error('db down'));
    await expect(service.tick()).resolves.toBeUndefined();
  });

  describe('closeStale', () => {
    it('closes pending doses older than 12h as "no record", without a responsible user', async () => {
      const { service, prisma } = setup([]);
      prisma.doseEvent.updateMany.mockResolvedValue({ count: 3 });
      const now = new Date('2026-11-29T20:00:00Z');
      await expect(service.closeStale(now)).resolves.toBe(3);
      expect(prisma.doseEvent.updateMany).toHaveBeenCalledWith({
        where: {
          status: 'pending',
          scheduledFor: { lt: new Date('2026-11-29T08:00:00Z') },
          reopenedAt: null,
        },
        data: {
          status: 'skipped',
          skipReason: AUTO_CLOSE_REASON,
          administeredAt: null,
          administeredById: null,
        },
      });
    });

    it('runs on every tick, before resident status is refreshed', async () => {
      const { service, prisma, residentStatus } = setup([]);
      const order: string[] = [];
      prisma.doseEvent.updateMany.mockImplementation(() => {
        order.push('close');
        return Promise.resolve({ count: 0 });
      });
      residentStatus.refresh.mockImplementation(() => {
        order.push('refresh');
        return Promise.resolve();
      });
      await service.tick();
      expect(order).toEqual(['close', 'refresh']);
    });
  });
});
