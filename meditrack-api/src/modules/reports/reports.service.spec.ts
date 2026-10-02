import { ReportsService } from './reports.service';
import { makeCache } from '../../infra/cache/fake-redis';
import { CacheKeys } from '../../infra/cache/cache-keys';

describe('ReportsService caching', () => {
  const setup = () => {
    const { cache, fake } = makeCache();
    const prisma = { doseEvent: { findMany: jest.fn().mockResolvedValue([]) } } as any;
    return { prisma, fake, cache, service: new ReportsService(prisma, cache) };
  };

  it('serves the dashboard from cache', async () => {
    const { service, prisma } = setup();
    const first = await service.dashboard();
    const calls = prisma.doseEvent.findMany.mock.calls.length;
    await service.dashboard();
    expect(prisma.doseEvent.findMany).toHaveBeenCalledTimes(calls);
    expect(first).toHaveProperty('stats');
  });

  it('caches summary per filter combination', async () => {
    const { service, prisma } = setup();
    await service.summary({ period: '30' });
    const afterFirst = prisma.doseEvent.findMany.mock.calls.length;
    await service.summary({ period: '30' });
    expect(prisma.doseEvent.findMany).toHaveBeenCalledTimes(afterFirst);

    await service.summary({ period: '7', drug: 'Dipirona' });
    expect(prisma.doseEvent.findMany.mock.calls.length).toBeGreaterThan(afterFirst);
  });

  it('normalises unknown periods to the 7 day key', async () => {
    const { service, cache } = setup();
    await service.summary({ period: 'garbage' });
    expect(await cache.get(CacheKeys.reportsSummary('7', 'all', 'all'))).not.toBeNull();
  });

  it('does not cache oversized user-controlled filters', async () => {
    const { service, fake } = setup();
    await service.summary({ drug: 'x'.repeat(500) });
    expect([...fake.store.keys()].some((k) => k.includes('xxxx'))).toBe(false);
  });
});
