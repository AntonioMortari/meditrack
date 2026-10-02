/** Requires running Postgres + Redis, see redis.e2e-spec.ts. */
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { RedisService } from './../src/infra/redis/redis.service';

describe('Global throttling (e2e)', () => {
  let app: INestApplication;
  let redis: RedisService;

  beforeAll(async () => {
    process.env.THROTTLE_LIMIT = '3';
    process.env.THROTTLE_TTL_SECONDS = '60';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    redis = app.get(RedisService);
    // other specs hit the same route/IP and leave counters behind
    await clearThrottleKeys();
  });

  const clearThrottleKeys = async () => {
    const keys = await redis.client!.keys('meditrack:v1:throttle:*');
    if (keys.length) await redis.client!.del(...keys);
  };

  afterAll(async () => {
    delete process.env.THROTTLE_LIMIT;
    delete process.env.THROTTLE_TTL_SECONDS;
    await clearThrottleKeys();
    await app.close();
  });

  it('shares counters in Redis and answers 429 over the limit', async () => {
    for (let i = 0; i < 3; i++) await request(app.getHttpServer()).get('/').expect(200);
    const res = await request(app.getHttpServer()).get('/').expect(429);
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    expect((await redis.client!.keys('meditrack:v1:throttle:*')).length).toBeGreaterThan(0);
  });
});
