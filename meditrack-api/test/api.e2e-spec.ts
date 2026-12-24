import {
  ConflictException,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/infra/database/prisma.service';
import { DoseSchedulerService } from '../src/modules/doses/dose-scheduler.service';
import { DosesService } from '../src/modules/doses/doses.service';
import { ResidentStatusService } from '../src/modules/doses/resident-status.service';
import { zonedDateString } from '../src/shared/time';
import { AllExceptionsFilter } from '../src/shared/filters/all-exceptions.filter';

// Needs a migrated PostgreSQL (DATABASE_URL). Everything created here is removed afterwards.
describe('API (e2e, PostgreSQL)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const suffix = `${Date.now()}`;
  const adminEmail = `e2e-admin-${suffix}@test.local`;
  const userEmail = `e2e-user-${suffix}@test.local`;
  const password = 'e2e-password-1';
  const residentIds: string[] = [];

  const login = async (email: string) => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password })
      .expect(201);
    return res.body.access_token as string;
  };

  beforeAll(async () => {
    process.env.JWT_SECRET ??= 'e2e-secret';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();

    prisma = app.get(PrismaService);
    const hash = await bcrypt.hash(password, 4);
    await prisma.user.create({
      data: {
        email: adminEmail,
        password: hash,
        role: 'ADMIN',
        profile: { create: { name: 'E2E Admin', initials: 'EA' } },
      },
    });
    await prisma.user.create({
      data: {
        email: userEmail,
        password: hash,
        role: 'USER',
        profile: { create: { name: 'E2E User', initials: 'EU' } },
      },
    });
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          { actorEmail: { in: [adminEmail, userEmail] } },
          { actorEmail: { contains: `e2e-ghost-${suffix}` } },
        ],
      },
    });
    await prisma.resident.deleteMany({ where: { id: { in: residentIds } } });
    await prisma.user.deleteMany({
      where: { email: { in: [adminEmail, userEmail] } },
    });
    await app.close();
  });

  it('rejects unauthenticated requests', async () => {
    await request(app.getHttpServer()).get('/residents').expect(401);
  });

  it('logout revokes the token in PostgreSQL and the token stops working', async () => {
    const token = await login(adminEmail);
    await request(app.getHttpServer())
      .get('/users/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Authorization', `Bearer ${token}`)
      .expect(201);
    expect(await prisma.revokedToken.count()).toBeGreaterThan(0);

    await request(app.getHttpServer())
      .get('/users/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
  });

  it('locks login with 429 after repeated failures', async () => {
    const email = `nobody-${suffix}@test.local`;
    for (let i = 0; i < 5; i++) {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email, password: 'wrong-password' })
        .expect(401);
    }
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'wrong-password' })
      .expect(429);
    expect(res.body.message).toMatch(/\d+ seconds/);
  });

  it('persists clinical fields and derives age from birthDate', async () => {
    const token = await login(adminEmail);
    const created = await request(app.getHttpServer())
      .post('/residents')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: `E2E Maria ${suffix}`,
        initials: 'EM',
        room: 'E2E-1',
        birthDate: '1946-03-12',
        gender: 'Feminino',
        allergies: 'Dipirona',
        caregiver: 'Ala A',
        emergencyContact: 'Filho',
        emergencyPhone: '(11) 99999-0000',
        notes: 'Dieta sem sal',
        status: 'Em dia',
      })
      .expect(201);
    residentIds.push(created.body.id);

    const fetched = await request(app.getHttpServer())
      .get(`/residents/${created.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(fetched.body).toMatchObject({
      gender: 'Feminino',
      allergies: 'Dipirona',
      caregiver: 'Ala A',
      emergencyContact: 'Filho',
      emergencyPhone: '(11) 99999-0000',
      notes: 'Dieta sem sal',
    });
    expect(fetched.body.birthDate.slice(0, 10)).toBe('1946-03-12');
    expect(fetched.body.age).toBeGreaterThanOrEqual(79);

    // Clearing optional fields works (the form sends null).
    const updated = await request(app.getHttpServer())
      .put(`/residents/${created.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ allergies: null, notes: null })
      .expect(200);
    expect(updated.body.allergies).toBeNull();
    expect(updated.body.gender).toBe('Feminino');
  });

  it('paginates and searches residents on the server', async () => {
    const token = await login(adminEmail);
    for (const n of ['A', 'B', 'C']) {
      const res = await request(app.getHttpServer())
        .post('/residents')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `E2E Page ${n} ${suffix}`, room: 'E2E-P', age: 70 })
        .expect(201);
      residentIds.push(res.body.id);
    }

    const page1 = await request(app.getHttpServer())
      .get('/residents')
      .query({ q: `E2E Page`, page: 1, pageSize: 2 })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(page1.body).toMatchObject({
      total: 3,
      page: 1,
      pageSize: 2,
      pageCount: 2,
    });
    expect(page1.body.items).toHaveLength(2);
    expect(page1.body.stats.total).toBeGreaterThanOrEqual(3);

    const page2 = await request(app.getHttpServer())
      .get('/residents')
      .query({ q: `e2e page`, page: 2, pageSize: 2 })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(page2.body.items).toHaveLength(1);

    await request(app.getHttpServer())
      .get('/residents')
      .query({ pageSize: 1000 })
      .set('Authorization', `Bearer ${token}`)
      .expect(400);

    const options = await request(app.getHttpServer())
      .get('/residents/options')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(options.body[0]).toEqual({
      id: expect.any(String),
      name: expect.any(String),
    });
  });

  it('USER can read but not write residents', async () => {
    const token = await login(userEmail);
    await request(app.getHttpServer())
      .get('/residents')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    await request(app.getHttpServer())
      .post('/residents')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'x', room: '1', age: 70 })
      .expect(403);
  });

  it('only SUPER_ADMIN reaches /admin', async () => {
    const token = await login(adminEmail);
    await request(app.getHttpServer())
      .get('/admin')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
  });

  describe('doses', () => {
    let residentId: string;
    let adminToken: string;
    let caregiverToken: string;
    const brtNow = () =>
      new Date().toLocaleTimeString('en-GB', {
        timeZone: 'America/Sao_Paulo',
        hour: '2-digit',
        minute: '2-digit',
      });

    beforeAll(async () => {
      adminToken = await login(adminEmail);
      caregiverToken = await login(userEmail);
      const resident = await request(app.getHttpServer())
        .post('/residents')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: `E2E Doses ${suffix}`,
          room: 'E2E-D',
          age: 80,
          status: 'Em dia',
        })
        .expect(201);
      residentId = resident.body.id;
      residentIds.push(residentId);
    });

    const listDoses = async (
      token: string,
      query: Record<string, string> = {},
    ) =>
      (
        await request(app.getHttpServer())
          .get('/doses')
          .query({ residentId, ...query })
          .set('Authorization', `Bearer ${token}`)
          .expect(200)
      ).body;

    it("generates today's doses when a prescription is created, and updating the schedule regenerates them", async () => {
      const created = await request(app.getHttpServer())
        .post('/prescriptions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          drug: 'E2E Drug',
          residentId,
          dose: '10mg',
          frequency: '2x ao dia',
          times: [brtNow(), '00:00'],
          status: 'Ativa',
        })
        .expect(201);

      const day = await listDoses(adminToken);
      expect(day.from).toBe(zonedDateString(new Date()));
      expect(day.items).toHaveLength(2);

      await request(app.getHttpServer())
        .patch(`/prescriptions/${created.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ times: [brtNow()] })
        .expect(200);
      expect((await listDoses(adminToken)).items).toHaveLength(1);

      // Pausing removes the pending doses.
      await request(app.getHttpServer())
        .patch(`/prescriptions/${created.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'Pausada' })
        .expect(200);
      expect((await listDoses(adminToken)).items).toHaveLength(0);

      await request(app.getHttpServer())
        .patch(`/prescriptions/${created.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'Ativa', times: [brtNow(), '00:00'] })
        .expect(200);
    });

    it('a caregiver (USER) confirms a dose; it records who, and cannot be registered twice', async () => {
      const { items } = await listDoses(caregiverToken, { status: 'pending' });
      const target = items.find((d: any) => !d.overdue) ?? items[0];

      const res = await request(app.getHttpServer())
        .patch(`/doses/${target.id}/confirm`)
        .set('Authorization', `Bearer ${caregiverToken}`)
        .send({ note: 'tudo certo' })
        .expect(200);
      expect(res.body).toMatchObject({
        status: expect.stringMatching(/confirmed|late/),
        note: 'tudo certo',
      });
      expect(res.body.administeredBy.name).toBe('E2E User');
      expect(res.body.administeredAt).toBeTruthy();

      await request(app.getHttpServer())
        .patch(`/doses/${target.id}/confirm`)
        .set('Authorization', `Bearer ${caregiverToken}`)
        .send({})
        .expect(409);
    });

    it('skipping requires a reason; overdue pending doses mark the resident as Atrasado until registered', async () => {
      const { items } = await listDoses(caregiverToken, { status: 'pending' });
      expect(items).toHaveLength(1);
      const dose = items[0];

      await request(app.getHttpServer())
        .patch(`/doses/${dose.id}/skip`)
        .set('Authorization', `Bearer ${caregiverToken}`)
        .send({})
        .expect(400);

      const status = async () =>
        (
          await request(app.getHttpServer())
            .get(`/residents/${residentId}`)
            .set('Authorization', `Bearer ${adminToken}`)
            .expect(200)
        ).body.status;

      if (dose.overdue) expect(await status()).toBe('Atrasado');

      const res = await request(app.getHttpServer())
        .patch(`/doses/${dose.id}/skip`)
        .set('Authorization', `Bearer ${caregiverToken}`)
        .send({ reason: 'Residente recusou' })
        .expect(200);
      expect(res.body).toMatchObject({
        status: 'skipped',
        skipReason: 'Residente recusou',
      });
      expect(await status()).toBe('Em dia');
    });

    it('only admins can reopen a registered dose', async () => {
      const { items } = await listDoses(adminToken, { status: 'skipped' });
      await request(app.getHttpServer())
        .patch(`/doses/${items[0].id}/reopen`)
        .set('Authorization', `Bearer ${caregiverToken}`)
        .expect(403);
      const res = await request(app.getHttpServer())
        .patch(`/doses/${items[0].id}/reopen`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(res.body).toMatchObject({
        status: 'pending',
        skipReason: null,
        administeredBy: null,
      });
    });

    it('validates query parameters', async () => {
      await request(app.getHttpServer())
        .get('/doses')
        .query({ date: 'hoje' })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);
      await request(app.getHttpServer())
        .get('/doses')
        .query({ status: 'weird' })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);
      await request(app.getHttpServer())
        .patch('/doses/not-a-uuid/confirm')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({})
        .expect(400);
    });
  });

  describe('passwords', () => {
    it('admins are created with a chosen password (min 8) and must change it; changing works', async () => {
      const superEmail = `e2e-super-${suffix}@test.local`;
      const newEmail = `e2e-new-${suffix}@test.local`;
      await prisma.user.create({
        data: {
          email: superEmail,
          password: await bcrypt.hash(password, 4),
          role: 'SUPER_ADMIN',
          profile: { create: { name: 'E2E Super', initials: 'ES' } },
        },
      });
      try {
        const superToken = await login(superEmail);
        await request(app.getHttpServer())
          .post('/admin/register')
          .set('Authorization', `Bearer ${superToken}`)
          .send({
            email: newEmail,
            password: 'short',
            name: 'Novo',
            initials: 'N',
          })
          .expect(400);
        await request(app.getHttpServer())
          .post('/admin/register')
          .set('Authorization', `Bearer ${superToken}`)
          .send({
            email: newEmail,
            password: 'temporary-pass-1',
            name: 'Novo',
            initials: 'N',
          })
          .expect(201);

        // The old shared default no longer works.
        await request(app.getHttpServer())
          .post('/auth/login')
          .send({ email: newEmail, password: 'changeme123' })
          .expect(401);

        const token = (
          await request(app.getHttpServer())
            .post('/auth/login')
            .send({ email: newEmail, password: 'temporary-pass-1' })
            .expect(201)
        ).body.access_token as string;
        const me = await request(app.getHttpServer())
          .get('/users/me')
          .set('Authorization', `Bearer ${token}`)
          .expect(200);
        expect(me.body.mustChangePassword).toBe(true);
        expect(me.body).not.toHaveProperty('password');

        await request(app.getHttpServer())
          .patch('/users/me/password')
          .set('Authorization', `Bearer ${token}`)
          .send({
            currentPassword: 'wrong-current',
            newPassword: 'my-own-password-1',
          })
          .expect(400);
        await request(app.getHttpServer())
          .patch('/users/me/password')
          .set('Authorization', `Bearer ${token}`)
          .send({
            currentPassword: 'temporary-pass-1',
            newPassword: 'my-own-password-1',
          })
          .expect(200);

        const after = await request(app.getHttpServer())
          .get('/users/me')
          .set('Authorization', `Bearer ${token}`)
          .expect(200);
        expect(after.body.mustChangePassword).toBe(false);
        await request(app.getHttpServer())
          .post('/auth/login')
          .send({ email: newEmail, password: 'my-own-password-1' })
          .expect(201);
      } finally {
        await prisma.user.deleteMany({
          where: { email: { in: [superEmail, newEmail] } },
        });
      }
    });
  });

  describe('automatic closing of old doses', () => {
    it('closes unregistered doses as "no record"; reopened ones stay pending', async () => {
      const adminToken = await login(adminEmail);
      const resident = await request(app.getHttpServer())
        .post('/residents')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: `E2E Close ${suffix}`, room: 'E2E-C', age: 80 })
        .expect(201);
      residentIds.push(resident.body.id);
      const prescription = await prisma.prescription.create({
        data: {
          drug: 'E2E Old',
          dose: '1mg',
          frequency: '1x ao dia',
          times: [],
          status: 'Ativa',
          residentId: resident.body.id,
        },
      });
      const old = new Date(Date.now() - 2 * 86_400_000);
      const stale = await prisma.doseEvent.create({
        data: {
          prescriptionId: prescription.id,
          residentId: resident.body.id,
          scheduledFor: old,
        },
      });
      const recent = await prisma.doseEvent.create({
        data: {
          prescriptionId: prescription.id,
          residentId: resident.body.id,
          scheduledFor: new Date(Date.now() - 2 * 3_600_000),
        },
      });

      const scheduler = app.get(DoseSchedulerService);
      await scheduler.tick();

      const day = zonedDateString(old);
      const closed = await request(app.getHttpServer())
        .get('/doses')
        .query({ date: day, residentId: resident.body.id })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      const dose = closed.body.items.find((d: any) => d.id === stale.id);
      expect(dose).toMatchObject({
        status: 'skipped',
        autoClosed: true,
        administeredBy: null,
        overdue: false,
      });
      expect(
        (await prisma.doseEvent.findUnique({ where: { id: recent.id } }))
          ?.status,
      ).toBe('pending');

      // An admin reopens it to register retroactively: the next tick must not close it again.
      await request(app.getHttpServer())
        .patch(`/doses/${stale.id}/reopen`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      await scheduler.tick();
      expect(
        (await prisma.doseEvent.findUnique({ where: { id: stale.id } }))
          ?.status,
      ).toBe('pending');

      const confirmed = await request(app.getHttpServer())
        .patch(`/doses/${stale.id}/confirm`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ note: 'registro retroativo' })
        .expect(200);
      expect(confirmed.body.status).toBe('late');
    });
  });
  describe('audit trail', () => {
    const audit = (token: string, query: Record<string, string> = {}) =>
      request(app.getHttpServer())
        .get('/audit')
        .query({ pageSize: '100', ...query })
        .set('Authorization', `Bearer ${token}`);

    it('is only readable by admins', async () => {
      const userToken = await login(userEmail);
      await audit(userToken).expect(403);
      await request(app.getHttpServer()).get('/audit').expect(401);
    });

    it('records who created and changed a resident, without storing the values', async () => {
      const adminToken = await login(adminEmail);
      const created = await request(app.getHttpServer())
        .post('/residents')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Auditada Silva', room: '77', age: 80 })
        .expect(201);
      const id = created.body.id as string;
      residentIds.push(id);
      await request(app.getHttpServer())
        .put(`/residents/${id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ allergies: 'dipirona-secreta' })
        .expect(200);

      const res = await audit(adminToken, { residentId: id }).expect(200);
      const actions = res.body.items.map((i: any) => i.action);
      expect(actions).toEqual(['resident.update', 'resident.create']);
      expect(res.body.items[0]).toMatchObject({
        actorEmail: adminEmail,
        actorName: 'E2E Admin',
        actorRole: 'ADMIN',
        entity: 'Resident',
        entityId: id,
        entityLabel: 'Auditada Silva',
        success: true,
        details: { fields: ['allergies'] },
      });
      expect(JSON.stringify(res.body)).not.toContain('dipirona-secreta');
    });

    it('records dose registrations and keeps who had registered a dose that was reopened', async () => {
      const adminToken = await login(adminEmail);
      const res = await audit(adminToken, { entity: 'Dose' }).expect(200);
      const actions = new Set(res.body.items.map((i: any) => i.action));
      expect(actions).toContain('dose.skip');
      expect(actions).toContain('dose.reopen');
      const reopens = res.body.items.filter(
        (i: any) => i.action === 'dose.reopen',
      );
      const byCaregiver = reopens.find(
        (i: any) => i.details.previousAdministeredBy,
      );
      expect(byCaregiver.details).toMatchObject({
        previousStatus: 'skipped',
        previousAdministeredBy: 'E2E User',
      });
      // Reopening a dose the system closed leaves no "previous person", only the automatic reason.
      expect(
        reopens.some((i: any) => i.details.previousAdministeredBy === null),
      ).toBe(true);
      const reopen = byCaregiver;
      expect(reopen.actorEmail).toBe(adminEmail);
    });

    it('records failed sign-ins and never the password', async () => {
      const ghost = `e2e-ghost-${suffix}@test.local`;
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: ghost, password: 'wrong-password' })
        .expect(401);
      const adminToken = await login(adminEmail);
      const res = await audit(adminToken, {
        action: 'auth.login',
        success: 'false',
        q: ghost,
      }).expect(200);
      expect(res.body.total).toBe(1);
      expect(res.body.items[0]).toMatchObject({
        actorEmail: ghost,
        success: false,
        details: { httpStatus: 401 },
      });
      expect(JSON.stringify(res.body)).not.toContain('wrong-password');
    });

    it('exports the filtered trail as CSV, only for admins, and audits the export', async () => {
      const adminToken = await login(adminEmail);
      const userToken = await login(userEmail);
      await request(app.getHttpServer())
        .get('/audit/export')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(403);

      const res = await request(app.getHttpServer())
        .get('/audit/export')
        .query({ entity: 'Resident' })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('auditoria.csv');
      expect(res.text).toContain('Auditada Silva');
      expect(res.text).not.toContain('E2E User');

      const log = await audit(adminToken, { action: 'audit.export' }).expect(
        200,
      );
      expect(log.body.items[0]).toMatchObject({
        actorEmail: adminEmail,
        entity: 'Audit',
        details: { filters: { entity: 'Resident' } },
      });
    });

    it('filters by period and validates query parameters', async () => {
      const adminToken = await login(adminEmail);
      const today = zonedDateString(new Date());
      const inRange = await audit(adminToken, { from: today, to: today });
      expect(inRange.body.total).toBeGreaterThan(0);
      const past = await audit(adminToken, {
        from: '2020-01-01',
        to: '2020-01-02',
      });
      expect(past.body.total).toBe(0);
      await audit(adminToken, { entity: 'Banana' }).expect(400);
      await audit(adminToken, { from: 'ontem' }).expect(400);
    });
  });

  it('rejects a stale reopen even when a concurrent update returns to the same values', async () => {
    const resident = await prisma.resident.create({
      data: { name: 'Reopen race', initials: 'RR', room: 'R', age: 75 },
    });
    residentIds.push(resident.id);
    const prescription = await prisma.prescription.create({
      data: {
        residentId: resident.id,
        drug: 'Race',
        dose: '1mg',
        frequency: '1x ao dia',
        times: [],
      },
    });
    const dose = await prisma.doseEvent.create({
      data: {
        residentId: resident.id,
        prescriptionId: prescription.id,
        scheduledFor: new Date(),
        status: 'confirmed',
        administeredAt: new Date(),
        note: 'registro anterior',
      },
    });
    let release!: () => void;
    let read!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const snapshotRead = new Promise<void>((resolve) => {
      read = resolve;
    });
    const audit = { record: jest.fn() };
    const wrapped = {
      doseEvent: {
        findUnique: async (args: any) => {
          const result = await prisma.doseEvent.findUnique(args);
          read();
          await gate;
          return result;
        },
        updateMany: (args: any) => prisma.doseEvent.updateMany(args),
      },
    };
    (wrapped as any).$transaction = (fn: (tx: any) => Promise<unknown>) =>
      fn(wrapped);
    const service = new DosesService(wrapped as any, {} as any, audit as any);
    const reopening = service.reopen(dose.id);
    try {
      await snapshotRead;
      await prisma.doseEvent.update({
        where: { id: dose.id },
        data: { note: 'alteração intermediária' },
      });
      await prisma.doseEvent.update({
        where: { id: dose.id },
        data: { note: 'registro anterior' },
      });
      const rejected =
        expect(reopening).rejects.toBeInstanceOf(ConflictException);
      release();
      await rejected;
      const latest = await prisma.doseEvent.findUniqueOrThrow({
        where: { id: dose.id },
      });
      expect(latest.status).toBe('confirmed');
      expect(latest.note).toBe('registro anterior');
      expect(latest.revision).toBe(dose.revision + 2);
      expect(audit.record).not.toHaveBeenCalled();
    } finally {
      release();
    }
  });

  it.each(['confirm', 'skip'] as const)(
    'rejects a stale %s after a dose is registered and reopened concurrently',
    async (action) => {
      const resident = await prisma.resident.create({
        data: { name: 'Pending race', initials: 'PR', room: 'R', age: 75 },
      });
      residentIds.push(resident.id);
      const prescription = await prisma.prescription.create({
        data: {
          residentId: resident.id,
          drug: 'Race',
          dose: '1mg',
          frequency: '1x ao dia',
          times: [],
        },
      });
      const dose = await prisma.doseEvent.create({
        data: {
          residentId: resident.id,
          prescriptionId: prescription.id,
          scheduledFor: new Date(),
          status: 'pending',
        },
      });
      let release!: () => void;
      let read!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const snapshotRead = new Promise<void>((resolve) => {
        read = resolve;
      });
      const wrapped = {
        doseEvent: {
          findUnique: async (args: any) => {
            const result = await prisma.doseEvent.findUnique(args);
            read();
            await gate;
            return result;
          },
          updateMany: (args: any) => prisma.doseEvent.updateMany(args),
        },
      };
      (wrapped as any).$transaction = (fn: (tx: any) => Promise<unknown>) =>
        fn(wrapped);
      const service = new DosesService(wrapped as any, {} as any, {} as any);
      const operation =
        action === 'confirm'
          ? service.confirm(dose.id, 'unused-user', {})
          : service.skip(dose.id, 'unused-user', { reason: 'teste' });
      try {
        await snapshotRead;
        await prisma.doseEvent.update({
          where: { id: dose.id },
          data: { status: 'confirmed' },
        });
        await prisma.doseEvent.update({
          where: { id: dose.id },
          data: { status: 'pending' },
        });
        const rejected =
          expect(operation).rejects.toBeInstanceOf(ConflictException);
        release();
        await rejected;
        const latest = await prisma.doseEvent.findUniqueOrThrow({
          where: { id: dose.id },
        });
        expect(latest.status).toBe('pending');
        expect(latest.revision).toBe(dose.revision + 2);
      } finally {
        release();
      }
    },
  );

  it('rejects stale revisions supplied by clients and accepts current ones', async () => {
    const token = await login(adminEmail);
    const resident = await prisma.resident.create({
      data: { name: 'Client revision', initials: 'CR', room: 'R', age: 75 },
    });
    residentIds.push(resident.id);
    const prescription = await prisma.prescription.create({
      data: {
        residentId: resident.id,
        drug: 'Revision',
        dose: '1mg',
        frequency: '1x ao dia',
        times: [],
      },
    });
    const scheduledFor = new Date(Date.now() - 60_000);
    const first = await prisma.doseEvent.create({
      data: {
        residentId: resident.id,
        prescriptionId: prescription.id,
        scheduledFor,
      },
    });
    const second = await prisma.doseEvent.create({
      data: {
        residentId: resident.id,
        prescriptionId: prescription.id,
        scheduledFor: new Date(scheduledFor.getTime() - 60_000),
      },
    });
    const listed = await request(app.getHttpServer())
      .get('/doses')
      .query({ residentId: resident.id })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(
      listed.body.items.find((item: any) => item.id === first.id).revision,
    ).toBe(first.revision);
    await prisma.doseEvent.update({
      where: { id: first.id },
      data: { note: 'outro usuário' },
    });
    await request(app.getHttpServer())
      .patch(`/doses/${first.id}/confirm`)
      .set('Authorization', `Bearer ${token}`)
      .send({ revision: first.revision })
      .expect(409);
    const currentFirst = await prisma.doseEvent.findUniqueOrThrow({
      where: { id: first.id },
    });
    const confirmed = await request(app.getHttpServer())
      .patch(`/doses/${first.id}/confirm`)
      .set('Authorization', `Bearer ${token}`)
      .send({ revision: currentFirst.revision })
      .expect(200);

    await prisma.doseEvent.update({
      where: { id: second.id },
      data: { note: 'outro usuário' },
    });
    await request(app.getHttpServer())
      .patch(`/doses/${second.id}/skip`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reason: 'Recusou', revision: second.revision })
      .expect(409);
    const currentSecond = await prisma.doseEvent.findUniqueOrThrow({
      where: { id: second.id },
    });
    await request(app.getHttpServer())
      .patch(`/doses/${second.id}/skip`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reason: 'Recusou', revision: currentSecond.revision })
      .expect(200);

    await prisma.doseEvent.update({
      where: { id: first.id },
      data: { note: 'alterado depois' },
    });
    await request(app.getHttpServer())
      .patch(`/doses/${first.id}/reopen`)
      .set('Authorization', `Bearer ${token}`)
      .send({ revision: confirmed.body.revision })
      .expect(409);
    const latest = await prisma.doseEvent.findUniqueOrThrow({
      where: { id: first.id },
    });
    await request(app.getHttpServer())
      .patch(`/doses/${first.id}/reopen`)
      .set('Authorization', `Bearer ${token}`)
      .send({ revision: latest.revision })
      .expect(200);
  });

  it.each(['confirm', 'skip', 'reopen'] as const)(
    'rolls back %s when resident status refresh fails',
    async (action) => {
      const token = await login(adminEmail);
      const resident = await prisma.resident.create({
        data: { name: 'Rollback dose', initials: 'RD', room: 'R', age: 75 },
      });
      residentIds.push(resident.id);
      const prescription = await prisma.prescription.create({
        data: {
          residentId: resident.id,
          drug: 'Rollback',
          dose: '1mg',
          frequency: '1x ao dia',
          times: [],
        },
      });
      const initialStatus = action === 'reopen' ? 'confirmed' : 'pending';
      const dose = await prisma.doseEvent.create({
        data: {
          residentId: resident.id,
          prescriptionId: prescription.id,
          scheduledFor: new Date(Date.now() - 60_000),
          status: initialStatus,
        },
      });
      const failure = jest
        .spyOn(app.get(ResidentStatusService), 'refresh')
        .mockRejectedValueOnce(new Error('simulated refresh failure'));
      try {
        await request(app.getHttpServer())
          .patch(`/doses/${dose.id}/${action}`)
          .set('Authorization', `Bearer ${token}`)
          .send(
            action === 'skip'
              ? { reason: 'Recusou', revision: dose.revision }
              : { revision: dose.revision },
          )
          .expect(500);
      } finally {
        failure.mockRestore();
      }
      const latest = await prisma.doseEvent.findUniqueOrThrow({
        where: { id: dose.id },
      });
      expect(latest.status).toBe(initialStatus);
      expect(latest.revision).toBe(dose.revision);
      expect(
        await prisma.auditLog.count({
          where: { entityId: dose.id, action: `dose.${action}` },
        }),
      ).toBe(0);
    },
  );
});
