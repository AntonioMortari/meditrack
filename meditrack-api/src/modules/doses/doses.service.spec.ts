import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { DosesService } from './doses.service';

const scheduledFor = new Date('2026-11-29T11:00:00Z'); // 08:00 São Paulo

function setup(
  dose: any = {
    id: 'd1',
    residentId: 'r1',
    prescriptionId: 'p1',
    residentId: 'r1',
    status: 'pending',
    revision: 0,
    scheduledFor,
  },
) {
  const final = {
    id: 'd1',
    scheduledFor,
    status: 'confirmed',
    administeredAt: null,
    administeredById: null,
    administeredBy: null,
    note: null,
    skipReason: null,
    resident: { id: 'r1' },
    prescription: { id: 'p1' },
  };
  const prisma = {
    doseEvent: {
      findUnique: jest.fn().mockResolvedValue(dose),
      findUniqueOrThrow: jest.fn().mockResolvedValue(final),
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      update: jest.fn().mockResolvedValue({}),
    },
    resident: {
      findUniqueOrThrow: jest
        .fn()
        .mockResolvedValue({ id: 'r1', name: 'Maria' }),
    },
    prescription: {
      findUniqueOrThrow: jest
        .fn()
        .mockResolvedValue({ id: 'p1', drug: 'Losartana' }),
    },
    user: {
      findUnique: jest.fn().mockResolvedValue({ id: 'u1', email: 'c@x.com' }),
    },
    profile: { findUnique: jest.fn().mockResolvedValue({ name: 'Carla' }) },
  } as any;
  prisma.$transaction = jest.fn((fn: (tx: any) => Promise<unknown>) =>
    fn(prisma),
  );
  const residentStatus = {
    refresh: jest.fn().mockResolvedValue(undefined),
  } as any;
  const audit = { record: jest.fn().mockResolvedValue(undefined) } as any;
  return {
    prisma,
    residentStatus,
    audit,
    service: new DosesService(prisma, residentStatus, audit),
  };
}

const at = (min: number) => new Date(scheduledFor.getTime() + min * 60_000);

describe('DosesService.confirm', () => {
  it('records who gave the dose and marks it confirmed when on time', async () => {
    const { service, prisma, residentStatus } = setup();
    await service.confirm('d1', 'u1', { note: ' ok ' }, at(5));
    expect(prisma.doseEvent.updateMany).toHaveBeenCalledWith({
      where: { id: 'd1', status: 'pending', revision: 0 },
      data: expect.objectContaining({
        status: 'confirmed',
        administeredById: 'u1',
        administeredAt: at(5),
        note: 'ok',
      }),
    });
    expect(residentStatus.refresh).toHaveBeenCalledWith('r1', at(5), prisma);
  });

  it('marks the dose late when confirmed past the tolerance', async () => {
    const { service, prisma } = setup();
    await service.confirm('d1', 'u1', {}, at(50));
    expect(prisma.doseEvent.updateMany.mock.calls[0][0].data.status).toBe(
      'late',
    );
  });

  it('refuses doses far in the future', async () => {
    const { service, prisma } = setup();
    await expect(
      service.confirm('d1', 'u1', {}, at(-90)),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.doseEvent.updateMany).not.toHaveBeenCalled();
  });

  it('409s when the dose was already registered, including a concurrent registration', async () => {
    const done = setup({
      id: 'd1',
      residentId: 'r1',
      status: 'confirmed',
      scheduledFor,
    });
    await expect(
      done.service.confirm('d1', 'u1', {}, at(5)),
    ).rejects.toBeInstanceOf(ConflictException);

    const race = setup();
    race.prisma.doseEvent.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      race.service.confirm('d1', 'u1', {}, at(5)),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('404s for unknown doses', async () => {
    const { service } = setup(null);
    await expect(service.confirm('x', 'u1', {}, at(5))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe('DosesService.skip and reopen', () => {
  it('skip stores the reason and the actor, without an administered time', async () => {
    const { service, prisma } = setup();
    await service.skip('d1', 'u1', { reason: ' Recusou ' }, at(5));
    expect(prisma.doseEvent.updateMany.mock.calls[0][0].data).toMatchObject({
      status: 'skipped',
      skipReason: 'Recusou',
      administeredById: 'u1',
      administeredAt: null,
    });
    expect(prisma.doseEvent.updateMany.mock.calls[0][0].where).toMatchObject({
      revision: 0,
    });
  });

  it('reopen clears who/when/why and keeps the previous registration in the audit trail', async () => {
    const { service, prisma, audit } = setup({
      id: 'd1',
      residentId: 'r1',
      status: 'confirmed',
      revision: 3,
      scheduledFor,
      administeredAt: at(2),
      administeredById: 'u1',
      reopenedAt: null,
      skipReason: null,
      note: 'ok',
      resident: { id: 'r1', name: 'Maria' },
      prescription: { drug: 'Losartana' },
      administeredBy: { email: 'c@x.com', profile: { name: 'Carla' } },
    });
    await service.reopen(
      'd1',
      { id: 'a1', email: 'a@x.com', role: 'ADMIN' },
      '1.2.3.4',
      at(5),
    );
    expect(prisma.doseEvent.updateMany).toHaveBeenCalledWith({
      where: { id: 'd1', status: 'confirmed', revision: 3 },
      data: {
        status: 'pending',
        administeredAt: null,
        administeredById: null,
        skipReason: null,
        note: null,
        reopenedAt: at(5),
      },
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'dose.reopen',
        entity: 'Dose',
        entityId: 'd1',
        entityLabel: 'Maria · Losartana',
        residentId: 'r1',
        ip: '1.2.3.4',
        actor: expect.objectContaining({ id: 'a1', role: 'ADMIN' }),
        details: expect.objectContaining({
          previousStatus: 'confirmed',
          previousAdministeredBy: 'Carla',
          hadNote: true,
        }),
      }),
    );
  });

  it('reopening a pending dose changes nothing and records nothing', async () => {
    const { service, prisma, audit } = setup();
    await service.reopen('d1');
    expect(prisma.doseEvent.updateMany).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('rejects a stale reopen without erasing a concurrent registration or auditing it', async () => {
    const { service, prisma, audit } = setup({
      id: 'd1',
      residentId: 'r1',
      status: 'confirmed',
      revision: 4,
      scheduledFor,
      reopenedAt: null,
      administeredAt: at(2),
      administeredById: 'u1',
      skipReason: null,
      note: null,
      resident: { id: 'r1', name: 'Maria' },
      prescription: { drug: 'Losartana' },
      administeredBy: null,
    });
    prisma.doseEvent.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.reopen('d1')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(audit.record).not.toHaveBeenCalled();
  });
});

describe('DosesService.list', () => {
  it('summarises the day and flags overdue doses', async () => {
    const { service, prisma } = setup();
    const row = (id: string, status: string, min: number) => ({
      id,
      status,
      scheduledFor: at(min),
      administeredAt: null,
      administeredBy: null,
      note: null,
      skipReason: null,
      resident: { id: 'r1' },
      prescription: { id: 'p1' },
    });
    prisma.doseEvent.findMany.mockResolvedValue([
      row('a', 'confirmed', 0),
      row('b', 'pending', 0), // overdue at +60
      row('c', 'pending', 55), // not yet overdue
      row('d', 'skipped', 0),
      row('e', 'late', 0),
    ]);
    const res = await service.list({ date: '2026-11-29' }, at(60));
    expect(res.summary).toEqual({
      total: 5,
      pending: 1,
      overdue: 1,
      confirmed: 1,
      late: 1,
      skipped: 1,
    });
    expect(
      (
        await service.list({ date: '2026-11-29', status: 'overdue' }, at(60))
      ).items.map((i) => i.id),
    ).toEqual(['b']);
    expect(
      (await service.list({ date: '2026-11-29', status: 'pending' }, at(60)))
        .items,
    ).toHaveLength(2);
  });

  it('validates the date range', async () => {
    const { service } = setup();
    await expect(service.list({ date: '2026-02-31' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(service.list({ from: '2026-11-01' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      service.list({ from: '2026-11-01', to: '2026-12-15' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.list({ from: '2026-11-01', to: '2026-12-01' }),
    ).resolves.toBeDefined(); // 31 days
  });
});
