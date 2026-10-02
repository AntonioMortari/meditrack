import { NotFoundException } from '@nestjs/common';
import { ResidentService } from './resident.service';
import { makeCache } from '../../infra/cache/fake-redis';
import { CacheKeys } from '../../infra/cache/cache-keys';

describe('ResidentService caching', () => {
  const row = {
    id: 'r1',
    name: 'Ana',
    status: 'Em dia',
    prescriptions: [{ status: 'Ativa', times: ['08:00'] }],
    doseEvents: [{ status: 'confirmed' }, { status: 'late' }],
  };
  const setup = () => {
    const { cache } = makeCache();
    const repo = {
      findAllWithStats: jest.fn().mockResolvedValue([row]),
      findById: jest.fn().mockResolvedValue({ id: 'r1', name: 'Ana' }),
      create: jest.fn().mockResolvedValue({ id: 'r2' }),
      update: jest.fn().mockResolvedValue({ id: 'r1' }),
      remove: jest.fn().mockResolvedValue({ id: 'r1' }),
    } as any;
    return { cache, repo, service: new ResidentService(repo, cache) };
  };

  it('caches the stats query but still derives per-request fields', async () => {
    const { service, repo } = setup();
    const first = await service.findAll();
    const second = await service.findAll();
    expect(repo.findAllWithStats).toHaveBeenCalledTimes(1);
    expect(first[0]).toMatchObject({ meds: 1, adherence: 50 });
    expect(second[0]).toHaveProperty('nextDose');
    expect(second[0]).not.toHaveProperty('prescriptions');
  });

  it('caches findOne and does not cache a missing resident', async () => {
    const { service, repo } = setup();
    await service.findOne('r1');
    await service.findOne('r1');
    expect(repo.findById).toHaveBeenCalledTimes(1);

    repo.findById.mockResolvedValue(null);
    await expect(service.findOne('x')).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.findOne('x')).rejects.toBeInstanceOf(NotFoundException);
    expect(repo.findById).toHaveBeenCalledTimes(3);
  });

  it.each(['create', 'update', 'remove'] as const)(
    '%s invalidates stats, prescriptions and reports',
    async (op) => {
      const { service, cache } = setup();
      const keys = [
        CacheKeys.residentsStats,
        CacheKeys.resident('r1'),
        CacheKeys.prescriptionsList,
        CacheKeys.prescription('p1'),
        CacheKeys.reportsDashboard,
        CacheKeys.reportsSummary('30', 'r1', 'all'),
      ];
      for (const k of keys) await cache.set(k, 1, 60);
      await (service as any)[op](op === 'create' ? {} : 'r1', {});
      for (const k of keys) {
        if (op === 'create' && k === CacheKeys.resident('r1')) continue;
        expect(await cache.get(k)).toBeNull();
      }
    },
  );
});
