import { AuditService } from './audit.service';

function setup() {
  const prisma = {
    auditLog: {
      create: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue([{ id: 'a1' }]),
      count: jest.fn().mockResolvedValue(21),
    },
  } as any;
  return { prisma, service: new AuditService(prisma) };
}

describe('AuditService.record', () => {
  it('stores the actor snapshot and the action', async () => {
    const { service, prisma } = setup();
    await service.record({
      actor: { id: 'u1', email: 'a@x.com', name: 'Ana', role: 'ADMIN' },
      action: 'resident.update',
      entity: 'Resident',
      entityId: 'r1',
      entityLabel: 'Maria',
      residentId: 'r1',
      details: { fields: ['room'] },
    });
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: 'u1',
        actorEmail: 'a@x.com',
        actorName: 'Ana',
        actorRole: 'ADMIN',
        action: 'resident.update',
        success: true,
        details: { fields: ['room'] },
      }),
    });
  });

  it('never throws when the database write fails', async () => {
    const { service, prisma } = setup();
    prisma.auditLog.create.mockRejectedValue(new Error('db down'));
    await expect(
      service.record({ action: 'x', entity: 'Auth' }),
    ).resolves.toBeUndefined();
  });
});

describe('AuditService.list', () => {
  it('paginates newest first and applies filters', async () => {
    const { service, prisma } = setup();
    const res = await service.list({
      page: 2,
      pageSize: 10,
      entity: 'Dose',
      residentId: '8f5d9d0e-0000-4000-8000-000000000000',
      success: 'false',
      from: '2026-11-01',
      to: '2026-11-29',
      q: ' maria ',
    });
    const args = prisma.auditLog.findMany.mock.calls[0][0];
    expect(args.orderBy).toEqual({ createdAt: 'desc' });
    expect(args.skip).toBe(10);
    expect(args.take).toBe(10);
    expect(args.where).toMatchObject({
      entity: 'Dose',
      success: false,
      residentId: '8f5d9d0e-0000-4000-8000-000000000000',
    });
    expect(args.where.createdAt.gte).toBeInstanceOf(Date);
    expect(args.where.createdAt.lt).toBeInstanceOf(Date);
    expect(args.where.OR).toHaveLength(3);
    expect(res).toMatchObject({ total: 21, page: 2, pageCount: 3 });
  });
});

describe('AuditService.exportCsv', () => {
  it('applies the filters, caps the rows and reports truncation', async () => {
    const { service, prisma } = setup();
    const many = Array.from({ length: 10_001 }, (_, i) => ({
      id: String(i),
      createdAt: new Date(),
      action: 'x',
      entity: 'Auth',
      success: true,
    }));
    prisma.auditLog.findMany.mockResolvedValue(many);
    const out = await service.exportCsv({ entity: 'Auth' });
    expect(prisma.auditLog.findMany.mock.calls[0][0]).toMatchObject({
      where: { entity: 'Auth' },
      take: 10_001,
    });
    expect(out.truncated).toBe(true);
    expect(out.csv.split('\r\n')).toHaveLength(10_000 + 2);
  });
});
