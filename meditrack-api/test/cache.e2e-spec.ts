/** Requires running Postgres + Redis, see redis.e2e-spec.ts. */
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as bcrypt from 'bcrypt';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/infra/database/prisma.service';
import { RedisService } from './../src/infra/redis/redis.service';
import { AllExceptionsFilter } from './../src/shared/filters/all-exceptions.filter';

describe('Cache-aside reads (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: RedisService;
  let auth: { Authorization: string };
  const email = `cache-${Date.now()}@meditrack.test`;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
    prisma = app.get(PrismaService);
    redis = app.get(RedisService);
    await prisma.user.create({
      data: { email, password: await bcrypt.hash('pw-123456', 4), role: 'SUPER_ADMIN' },
    });
    const { body } = await http().post('/auth/login').send({ email, password: 'pw-123456' });
    auth = { Authorization: `Bearer ${body.access_token}` };
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await app.close();
  });

  it('residents: list is cached, writes invalidate, prescription list follows rename', async () => {
    const created = await http()
      .post('/residents')
      .set(auth)
      .send({ name: 'Cache Test', initials: 'CT', room: '1', age: 80 })
      .expect(201);
    const id = created.body.id;

    const presc = await http()
      .post('/prescriptions')
      .set(auth)
      .send({ drug: 'Dipirona', dose: '1', frequency: 'daily', times: ['08:00'], residentId: id })
      .expect(201);

    await http().get('/residents').set(auth).expect(200);
    expect(await redis.client!.exists('meditrack:v1:residents:stats')).toBe(1);

    // Bypass the service: DB changes are invisible until the cache is invalidated (proves a hit).
    await prisma.resident.update({ where: { id }, data: { name: 'Direct DB' } });
    const list2 = await http().get('/residents').set(auth).expect(200);
    expect(list2.body.find((r: any) => r.id === id).name).toBe('Cache Test');

    await http().get('/prescriptions').set(auth).expect(200);
    await http().put(`/residents/${id}`).set(auth).send({ name: 'Renamed' }).expect(200);

    const list3 = await http().get('/residents').set(auth).expect(200);
    expect(list3.body.find((r: any) => r.id === id).name).toBe('Renamed');
    const prescs = await http().get('/prescriptions').set(auth).expect(200);
    expect(prescs.body.find((p: any) => p.id === presc.body.id).resident).toBe('Renamed');

    await http().delete(`/residents/${id}`).set(auth).expect(200);
    await http().get(`/residents/${id}`).set(auth).expect(404);
    const after = await http().get('/prescriptions').set(auth).expect(200);
    expect(after.body.find((p: any) => p.id === presc.body.id)).toBeUndefined();
  });

  it('reports are cached and invalidated by prescription writes', async () => {
    const dash1 = await http().get('/reports/dashboard').set(auth).expect(200);
    expect(await redis.client!.exists('meditrack:v1:reports:dashboard')).toBe(1);
    await http().get('/reports/summary?period=30').set(auth).expect(200);
    expect(await redis.client!.exists('meditrack:v1:reports:summary:30:all:all')).toBe(1);
    expect(dash1.body).toHaveProperty('stats');

    const resident = await http()
      .post('/residents')
      .set(auth)
      .send({ name: 'Report Test', initials: 'RT', room: '2', age: 70 })
      .expect(201);
    expect(await redis.client!.exists('meditrack:v1:reports:dashboard')).toBe(0);
    expect(await redis.client!.exists('meditrack:v1:reports:summary:30:all:all')).toBe(0);
    await http().delete(`/residents/${resident.body.id}`).set(auth).expect(200);
  });

  it('keeps serving when Redis is unavailable for a request', async () => {
    const spy = jest.spyOn(redis.client!, 'get').mockRejectedValue(new Error('down'));
    await http().get('/professionals').set(auth).expect(200);
    spy.mockRestore();
  });
});
