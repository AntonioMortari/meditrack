import { FakeRedis, makeCache } from './fake-redis';

describe('CacheService', () => {
  it('getOrSet loads once and serves from cache afterwards', async () => {
    const { cache } = makeCache();
    const loader = jest.fn().mockResolvedValue({ a: 1 });
    expect(await cache.getOrSet('k', 10, loader)).toEqual({ a: 1 });
    expect(await cache.getOrSet('k', 10, loader)).toEqual({ a: 1 });
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('does not cache null results', async () => {
    const { cache } = makeCache();
    const loader = jest.fn().mockResolvedValue(null);
    await cache.getOrSet('k', 10, loader);
    await cache.getOrSet('k', 10, loader);
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('del and delByPrefix invalidate', async () => {
    const { cache } = makeCache();
    await cache.set('a:1', 1, 10);
    await cache.set('a:2', 2, 10);
    await cache.set('b:1', 3, 10);
    await cache.del('a:1');
    expect(await cache.get('a:1')).toBeNull();
    await cache.delByPrefix('a:');
    expect(await cache.get('a:2')).toBeNull();
    expect(await cache.get('b:1')).toBe(3);
  });

  it('incr sets ttl on first hit only', async () => {
    const { cache, fake } = makeCache();
    expect(await cache.incr('c', 60)).toBe(1);
    fake.ttls.clear();
    expect(await cache.incr('c', 60)).toBe(2);
    expect(fake.ttls.size).toBe(0);
  });

  it('degrades to a cache miss when Redis fails', async () => {
    const fake = new FakeRedis();
    const { cache } = makeCache(fake);
    fake.fail = true;
    const loader = jest.fn().mockResolvedValue('v');
    expect(await cache.getOrSet('k', 10, loader)).toBe('v');
    await expect(cache.del('k')).resolves.toBeUndefined();
    expect(await cache.incr('c', 10)).toBe(0);
  });
});
