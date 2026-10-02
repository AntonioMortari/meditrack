import { PrescriptionService } from './prescription.service';
import { makeCache } from '../../infra/cache/fake-redis';
import { CacheKeys } from '../../infra/cache/cache-keys';

describe('PrescriptionService caching', () => {
  const setup = () => {
    const { cache } = makeCache();
    const row = { id: 'p1', drug: 'X', resident: { name: 'Ana' } };
    const repo = {
      findAll: jest.fn().mockResolvedValue([row]),
      findById: jest.fn().mockResolvedValue(row),
      create: jest.fn().mockResolvedValue({ id: 'p2' }),
      update: jest.fn().mockResolvedValue({ id: 'p1' }),
      remove: jest.fn().mockResolvedValue({ id: 'p1' }),
    } as any;
    return { cache, repo, service: new PrescriptionService(repo, cache) };
  };

  it('caches the flattened list and item', async () => {
    const { service, repo } = setup();
    expect((await service.findAll())![0].resident).toBe('Ana');
    expect((await service.findAll())![0].resident).toBe('Ana');
    expect((await service.findOne('p1')).resident).toBe('Ana');
    expect((await service.findOne('p1')).resident).toBe('Ana');
    expect(repo.findAll).toHaveBeenCalledTimes(1);
    expect(repo.findById).toHaveBeenCalledTimes(1);
  });

  it.each(['create', 'update', 'remove'] as const)(
    '%s invalidates list, resident stats and reports',
    async (op) => {
      const { service, cache } = setup();
      const keys = [
        CacheKeys.prescriptionsList,
        CacheKeys.prescription('p1'),
        CacheKeys.residentsStats,
        CacheKeys.reportsDashboard,
        CacheKeys.reportsSummary('7', 'all', 'all'),
      ];
      for (const k of keys) await cache.set(k, 1, 60);
      await (service as any)[op](op === 'create' ? {} : 'p1', {});
      for (const k of keys) {
        if (op === 'create' && k === CacheKeys.prescription('p1')) continue;
        expect(await cache.get(k)).toBeNull();
      }
    },
  );
});
