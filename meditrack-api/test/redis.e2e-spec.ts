/**
 * Requires running Postgres (DATABASE_URL, migrated) and Redis (REDIS_URL):
 *   docker compose up -d && npm run test:e2e
 */
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as bcrypt from 'bcrypt';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/infra/database/prisma.service';
import { RedisService } from './../src/infra/redis/redis.service';
import { LastAccessService } from './../src/modules/auth/last-access.service';
import { AllExceptionsFilter } from './../src/shared/filters/all-exceptions.filter';

describe('Redis flows (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: RedisService;
  const email = `e2e-${Date.now()}@meditrack.test`;
  const password = 'e2e-password';
  let userId: string;

  const login = (pw = password) =>
    request(app.getHttpServer()).post('/auth/login').send({ email, password: pw });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
    prisma = app.get(PrismaService);
    redis = app.get(RedisService);
    const user = await prisma.user.create({
      data: { email, password: await bcrypt.hash(password, 4), role: 'SUPER_ADMIN' },
    });
    userId = user.id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await redis.client?.flushdb();
    await app.close();
  });

  it('caches the authenticated user and invalidates it when the admin is updated', async () => {
    const { body } = await login().expect(201);
    const auth = { Authorization: `Bearer ${body.access_token}` };

    await request(app.getHttpServer()).get('/users/me').set(auth).expect(200);
    expect(await redis.client!.exists(`meditrack:v1:user:${userId}`)).toBe(1);

    await request(app.getHttpServer())
      .patch(`/admin/${userId}`)
      .set(auth)
      .send({ role: 'SUPER_ADMIN' })
      .expect(200);
    expect(await redis.client!.exists(`meditrack:v1:user:${userId}`)).toBe(0);
  });

  it('flushes lastAccess to Postgres in batch', async () => {
    const before = (await prisma.user.findUniqueOrThrow({ where: { id: userId } })).lastAccess;
    await app.get(LastAccessService).flush();
    const after = (await prisma.user.findUniqueOrThrow({ where: { id: userId } })).lastAccess;
    expect(after.getTime()).toBeGreaterThan(before.getTime());
  });

  it('logout revokes the token', async () => {
    const { body } = await login().expect(201);
    const auth = { Authorization: `Bearer ${body.access_token}` };
    await request(app.getHttpServer()).get('/users/me').set(auth).expect(200);
    await request(app.getHttpServer()).post('/auth/logout').set(auth).expect(201);
    await request(app.getHttpServer()).get('/users/me').set(auth).expect(401);
  });

  it('rate limits login after 5 failures (6th attempt gets 429)', async () => {
    for (let i = 0; i < 5; i++) await login('wrong-password').expect(401);
    await login('wrong-password').expect(429);
    await login().expect(429);
  });
});
