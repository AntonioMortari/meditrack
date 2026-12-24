import { NotFoundException } from '@nestjs/common';
import { PrescriptionService } from './prescription.service';

describe('PrescriptionService', () => {
  const row = { id: 'p1', drug: 'X', resident: { name: 'Ana' } };
  const setup = (found: any = row) => {
    const repo = {
      findPage: jest.fn().mockResolvedValue([row]),
      count: jest.fn().mockResolvedValue(1),
      stats: jest.fn().mockResolvedValue({ total: 1, active: 1 }),
      findById: jest.fn().mockResolvedValue(found),
    } as any;
    const scheduler = {
      syncPrescription: jest.fn().mockResolvedValue(undefined),
    } as any;
    const prisma = {} as any;
    prisma.$queryRaw = jest.fn().mockResolvedValue([{ residentId: 'r1' }]);
    prisma.$transaction = jest.fn((fn: (tx: any) => Promise<unknown>) =>
      fn(prisma),
    );
    return {
      repo,
      scheduler,
      service: new PrescriptionService(repo, scheduler, prisma),
    };
  };

  it('flattens the resident name in lists and details', async () => {
    const { service } = setup();
    const list = await service.findAll({ status: 'Ativa' });
    expect(list.items[0].resident).toBe('Ana');
    expect(list.stats).toEqual({ total: 1, active: 1 });
    expect((await service.findOne('p1')).resident).toBe('Ana');
  });

  it('passes search and status filters to the repository', async () => {
    const { service, repo } = setup();
    await service.findAll({ q: 'dip', status: 'Ativa', page: 3, pageSize: 5 });
    expect(repo.findPage).toHaveBeenCalledWith({
      q: 'dip',
      status: 'Ativa',
      skip: 10,
      take: 5,
    });
  });

  it('re-syncs scheduled doses after every write', async () => {
    const { service, repo, scheduler } = setup();
    repo.create = jest.fn().mockResolvedValue({ id: 'p9', residentId: 'r1' });
    repo.update = jest.fn().mockResolvedValue({ id: 'p1', residentId: 'r1' });
    repo.remove = jest.fn().mockResolvedValue({ id: 'p1', residentId: 'r1' });
    await service.create({});
    expect(scheduler.syncPrescription).toHaveBeenLastCalledWith(
      'p9',
      expect.any(Date),
      expect.any(Object),
      ['r1'],
    );
    await service.update('p1', {});
    expect(scheduler.syncPrescription).toHaveBeenLastCalledWith(
      'p1',
      expect.any(Date),
      expect.any(Object),
      ['r1', 'r1'],
    );
    await service.remove('p1');
    expect(scheduler.syncPrescription).toHaveBeenCalledTimes(3);
  });

  it('refreshes both residents when a prescription changes owner', async () => {
    const { service, repo, scheduler } = setup();
    repo.update = jest.fn().mockResolvedValue({ id: 'p1', residentId: 'r2' });
    await service.update('p1', { residentId: 'r2' });
    expect(scheduler.syncPrescription).toHaveBeenCalledWith(
      'p1',
      expect.any(Date),
      expect.any(Object),
      ['r1', 'r2'],
    );
  });

  it('findOne 404s when missing', async () => {
    const { service } = setup(null);
    await expect(service.findOne('x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
