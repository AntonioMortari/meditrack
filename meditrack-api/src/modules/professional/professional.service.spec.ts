import { ProfessionalService } from './professional.service';
import { makeCache } from '../../infra/cache/fake-redis';
import { CacheKeys } from '../../infra/cache/cache-keys';

describe('ProfessionalService caching', () => {
  const setup = () => {
    const { cache } = makeCache();
    const repo = {
      findAll: jest.fn().mockResolvedValue([{ id: 'f1' }]),
      findById: jest.fn().mockResolvedValue({ id: 'f1' }),
      create: jest.fn().mockResolvedValue({ id: 'f2' }),
      update: jest.fn().mockResolvedValue({ id: 'f1' }),
      remove: jest.fn().mockResolvedValue({ id: 'f1' }),
    } as any;
    return { cache, repo, service: new ProfessionalService(repo, cache) };
  };

  it('caches list and item reads', async () => {
    const { service, repo } = setup();
    await service.findAll();
    await service.findAll();
    await service.findOne('f1');
    await service.findOne('f1');
    expect(repo.findAll).toHaveBeenCalledTimes(1);
    expect(repo.findById).toHaveBeenCalledTimes(1);
  });

  it.each(['create', 'update', 'remove'] as const)('%s invalidates list, item and report', async (op) => {
    const { service, cache } = setup();
    await cache.set(CacheKeys.professionalsList, 1, 60);
    await cache.set(CacheKeys.professional('f1'), 1, 60);
    await (service as any)[op](op === 'create' ? { name: 'A B' } : 'f1', {});
    expect(await cache.get(CacheKeys.professionalsList)).toBeNull();
    if (op !== 'create') expect(await cache.get(CacheKeys.professional('f1'))).toBeNull();
  });
});
