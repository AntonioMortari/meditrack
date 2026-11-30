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
    return {
      repo,
      scheduler,
      service: new PrescriptionService(repo, scheduler),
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
    repo.create = jest.fn().mockResolvedValue({ id: 'p9' });
    repo.update = jest.fn().mockResolvedValue({ id: 'p1' });
    repo.remove = jest.fn().mockResolvedValue({ id: 'p1' });
    await service.create({});
    expect(scheduler.syncPrescription).toHaveBeenLastCalledWith('p9');
    await service.update('p1', {});
    expect(scheduler.syncPrescription).toHaveBeenLastCalledWith('p1');
    await service.remove('p1');
    expect(scheduler.syncPrescription).toHaveBeenCalledTimes(3);
  });

  it('findOne 404s when missing', async () => {
    const { service } = setup(null);
    await expect(service.findOne('x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
