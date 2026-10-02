import { AdminService } from './admin.service';
import { makeCache } from '../../infra/cache/fake-redis';
import { CacheKeys } from '../../infra/cache/cache-keys';

describe('AdminService cache invalidation', () => {
  const setup = async () => {
    const { cache } = makeCache();
    const user = { id: 'u1', email: 'a@b.com', role: 'ADMIN', password: 'h', profile: null };
    const repo = {
      findById: jest.fn().mockResolvedValue(user),
      update: jest.fn().mockResolvedValue(user),
      remove: jest.fn().mockResolvedValue(user),
    } as any;
    const service = new AdminService(repo, cache);
    for (const k of [CacheKeys.user('u1'), CacheKeys.usersMe('u1'), CacheKeys.adminList]) {
      await cache.set(k, 1, 60);
    }
    return { service, cache };
  };

  const expectCleared = async (cache: any) => {
    expect(await cache.get(CacheKeys.user('u1'))).toBeNull();
    expect(await cache.get(CacheKeys.usersMe('u1'))).toBeNull();
    expect(await cache.get(CacheKeys.adminList)).toBeNull();
  };

  it('update invalidates user caches', async () => {
    const { service, cache } = await setup();
    await service.update('u1', { role: 'SUPER_ADMIN' } as any);
    await expectCleared(cache);
  });

  it('remove invalidates user caches', async () => {
    const { service, cache } = await setup();
    await service.remove('u1');
    await expectCleared(cache);
  });
});
