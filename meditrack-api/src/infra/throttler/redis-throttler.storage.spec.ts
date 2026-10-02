import { RedisThrottlerStorage } from './redis-throttler.storage';

describe('RedisThrottlerStorage', () => {
  it('falls back to in-memory counting when Redis is not configured', async () => {
    const storage = new RedisThrottlerStorage({ client: null } as any);
    const first = await storage.increment('k', 1000, 2, 1000, 'default');
    await storage.increment('k', 1000, 2, 1000, 'default');
    const third = await storage.increment('k', 1000, 2, 1000, 'default');
    expect(first.totalHits).toBe(1);
    expect(third.isBlocked).toBe(true);
  });

  it('falls back when the Redis call fails', async () => {
    const storage = new RedisThrottlerStorage({
      client: { eval: jest.fn().mockRejectedValue(new Error('down')) },
    } as any);
    const rec = await storage.increment('k', 1000, 5, 1000, 'default');
    expect(rec.totalHits).toBe(1);
    expect(rec.isBlocked).toBe(false);
  });
});
