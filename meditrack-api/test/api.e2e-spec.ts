import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/infra/database/prisma.service';
import { DoseSchedulerService } from '../src/modules/doses/dose-scheduler.service';
import { zonedDateString } from '../src/shared/time';
import { AllExceptionsFilter } from '../src/shared/filters/all-exceptions.filter';

// Needs a migrated PostgreSQL (DATABASE_URL). Everything created here is removed afterwards.
describe('API (e2e, PostgreSQL)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const suffix = `${Date.now()}`;
  const adminEmail = `e2e-admin-${suffix}@test.local`;
  const userEmail = `e2e-user-${suffix}@test.local`;
  const superEmail = `e2e-admin-list-super-${suffix}@test.local`;
  const temporaryEmail = `e2e-temporary-${suffix}@test.local`;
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
    await prisma.user.create({
      data: { email: superEmail, password: hash, role: 'SUPER_ADMIN' },
    });
    await prisma.user.create({
      data: {
        email: temporaryEmail,
        password: hash,
        role: 'ADMIN',
        mustChangePassword: true,
      },
    });
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          {
            actorEmail: {
              in: [adminEmail, userEmail, superEmail, temporaryEmail],
            },
          },
          { actorEmail: { contains: `e2e-ghost-${suffix}` } },
        ],
      },
    });
    await prisma.resident.deleteMany({ where: { id: { in: residentIds } } });
    await prisma.user.deleteMany({
      where: {
        email: { in: [adminEmail, userEmail, superEmail, temporaryEmail] },
      },
    });
    await app.close();
  });

  it('rejects unauthenticated requests', async () => {
    await request(app.getHttpServer()).get('/residents').expect(401);
  });

  it('lists administrators without presenting ordinary users as admins', async () => {
    const token = await login(superEmail);
    const response = await request(app.getHttpServer())
      .get('/admin')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const emails = response.body.map((user: { email: string }) => user.email);
    expect(emails).toContain(adminEmail);
    expect(emails).toContain(superEmail);
    expect(emails).not.toContain(userEmail);
  });

  it('shows the earliest actual pending dose in the resident list', async () => {
    const token = await login(adminEmail);
    const resident = await prisma.resident.create({
      data: {
        name: `E2E Próxima ${suffix}`,
        initials: 'EP',
        room: 'E2E',
        age: 70,
      },
    });
    residentIds.push(resident.id);
    const prescription = await prisma.prescription.create({
      data: {
        residentId: resident.id,
        drug: 'Teste',
        dose: '1',
        frequency: '1x por semana',
        times: ['08:00'],
      },
    });
    const first = new Date(Date.now() + 20 * 60_000);
    const second = new Date(Date.now() + 40 * 60_000);
    await prisma.doseEvent.createMany({
      data: [first, second].map((scheduledFor) => ({
        residentId: resident.id,
        prescriptionId: prescription.id,
        scheduledFor,
      })),
    });
    const response = await request(app.getHttpServer())
      .get('/residents')
      .query({ q: `E2E Próxima ${suffix}` })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const time = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      hour: '2-digit',
      minute: '2-digit',
    }).format(first);
    expect(response.body.items[0].nextDose).toContain(time);
  });

  it('only administrators can save institution settings', async () => {
    const adminToken = await login(adminEmail);
    const userToken = await login(userEmail);
    const original = await prisma.institution.findUnique({
      where: { id: 'default' },
    });
    try {
      await request(app.getHttpServer())
        .put('/institution')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'E2E Institution' })
        .expect(403);
      await request(app.getHttpServer())
        .put('/institution')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'E2E Institution', phone: '123' })
        .expect(200);
      await request(app.getHttpServer())
        .get('/institution')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200)
        .expect(({ body }) => {
          expect(body.name).toBe('E2E Institution');
        });
    } finally {
      if (original) {
        await prisma.institution.update({
          where: { id: 'default' },
          data: {
            name: original.name,
            email: original.email,
            phone: original.phone,
            address: original.address,
          },
        });
      } else {
        await prisma.institution.deleteMany({ where: { id: 'default' } });
      }
    }
  });

  it('requires changing a temporary password before accessing protected data', async () => {
    const token = await login(temporaryEmail);
    const auth = `Bearer ${token}`;
    await request(app.getHttpServer())
      .get('/users/me')
      .set('Authorization', auth)
      .expect(200);
    await request(app.getHttpServer())
      .get('/residents')
      .set('Authorization', auth)
      .expect(403);
    await request(app.getHttpServer())
      .patch('/users/me/password')
      .set('Authorization', auth)
      .send({ currentPassword: password, newPassword: 'new-e2e-password-2' })
      .expect(200);
    await request(app.getHttpServer())
      .get('/residents')
      .set('Authorization', auth)
      .expect(200);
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

  describe('atomic prescription scheduling', () => {
    let token: string;
    let residentId: string;

    beforeAll(async () => {
      token = await login(adminEmail);
      const resident = await request(app.getHttpServer())
        .post('/residents')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `Atomic ${suffix}`, room: 'AT', age: 75 })
        .expect(201);
      residentId = resident.body.id;
      residentIds.push(residentId);
    });

    const createPrescription = () =>
      request(app.getHttpServer())
        .post('/prescriptions')
        .set('Authorization', `Bearer ${token}`)
        .send({
          drug: 'Atomic medicine',
          residentId,
          dose: '1mg',
          frequency: '1x ao dia',
          times: ['08:00'],
          status: 'Ativa',
        })
        .expect(201);

    it('rejects inverted partial updates without changing the prescription or its doses', async () => {
      const created = await createPrescription();
      const id = created.body.id as string;
      const before = await prisma.prescription.findUniqueOrThrow({
        where: { id },
      });
      const doses = await prisma.doseEvent.findMany({
        where: { prescriptionId: id },
        orderBy: { scheduledFor: 'asc' },
      });
      await request(app.getHttpServer())
        .patch(`/prescriptions/${id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          endDate: new Date(
            before.startDate.getTime() - 3 * 86400000,
          ).toISOString(),
        })
        .expect(400);
      expect(
        await prisma.prescription.findUniqueOrThrow({ where: { id } }),
      ).toEqual(before);
      expect(
        await prisma.doseEvent.findMany({
          where: { prescriptionId: id },
          orderBy: { scheduledFor: 'asc' },
        }),
      ).toEqual(doses);
    });

    it('rolls back the prescription and pending doses when regeneration fails', async () => {
      const created = await createPrescription();
      const id = created.body.id as string;
      const before = await prisma.doseEvent.findMany({
        where: { prescriptionId: id },
        orderBy: { scheduledFor: 'asc' },
      });
      expect(before.length).toBeGreaterThan(0);
      const scheduler = app.get(DoseSchedulerService);
      const failure = jest
        .spyOn(scheduler, 'generateForDate')
        .mockRejectedValueOnce(new Error('simulated failure'));
      try {
        await request(app.getHttpServer())
          .patch(`/prescriptions/${id}`)
          .set('Authorization', `Bearer ${token}`)
          .send({ status: 'Pausada' })
          .expect(500);
      } finally {
        failure.mockRestore();
      }
      expect(
        (await prisma.prescription.findUniqueOrThrow({ where: { id } })).status,
      ).toBe('Ativa');
      const after = await prisma.doseEvent.findMany({
        where: { prescriptionId: id },
        orderBy: { scheduledFor: 'asc' },
      });
      expect(after.map((dose) => dose.id)).toEqual(
        before.map((dose) => dose.id),
      );
    });

    it('rolls back creation and deletion when dose synchronization fails', async () => {
      const scheduler = app.get(DoseSchedulerService);
      const failure = jest
        .spyOn(scheduler, 'generateForDate')
        .mockRejectedValueOnce(new Error('simulated failure'));
      try {
        await request(app.getHttpServer())
          .post('/prescriptions')
          .set('Authorization', `Bearer ${token}`)
          .send({
            drug: 'Must rollback',
            residentId,
            dose: '1mg',
            frequency: '1x ao dia',
            times: ['08:00'],
          })
          .expect(500);
      } finally {
        failure.mockRestore();
      }
      expect(
        await prisma.prescription.count({
          where: { drug: 'Must rollback', residentId },
        }),
      ).toBe(0);

      const created = await createPrescription();
      const id = created.body.id as string;
      const before = await prisma.doseEvent.count({
        where: { prescriptionId: id },
      });
      const deletionFailure = jest
        .spyOn(scheduler, 'generateForDate')
        .mockRejectedValueOnce(new Error('simulated failure'));
      try {
        await request(app.getHttpServer())
          .delete(`/prescriptions/${id}`)
          .set('Authorization', `Bearer ${token}`)
          .expect(500);
      } finally {
        deletionFailure.mockRestore();
      }
      expect(
        await prisma.prescription.findUnique({ where: { id } }),
      ).not.toBeNull();
      expect(
        await prisma.doseEvent.count({ where: { prescriptionId: id } }),
      ).toBe(before);
    });

    it('does not regenerate an old schedule while an edit is in progress', async () => {
      const created = await createPrescription();
      const id = created.body.id as string;
      const scheduler = app.get(DoseSchedulerService);
      const original = scheduler.syncPrescription.bind(scheduler);
      let release!: () => void;
      let started!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const locked = new Promise<void>((resolve) => {
        started = resolve;
      });
      const spy = jest
        .spyOn(scheduler, 'syncPrescription')
        .mockImplementation(async (...args) => {
          started();
          await gate;
          await original(...args);
        });
      try {
        const update = request(app.getHttpServer())
          .patch(`/prescriptions/${id}`)
          .set('Authorization', `Bearer ${token}`)
          .send({ status: 'Pausada' })
          .then((response) => response);
        await locked;
        let generated = false;
        const generation = scheduler
          .generateForDate(zonedDateString(new Date()), id)
          .then(() => {
            generated = true;
          });
        await new Promise((resolve) => setTimeout(resolve, 100));
        expect(generated).toBe(false);
        release();
        expect((await update).status).toBe(200);
        await generation;
        expect(
          await prisma.doseEvent.count({
            where: { prescriptionId: id, status: 'pending' },
          }),
        ).toBe(0);
      } finally {
        release();
        spy.mockRestore();
      }
    });

    it('keeps paused prescriptions empty with concurrent generators', async () => {
      const created = await createPrescription();
      const id = created.body.id as string;
      const scheduler = app.get(DoseSchedulerService);
      for (let attempt = 0; attempt < 4; attempt++) {
        await request(app.getHttpServer())
          .patch(`/prescriptions/${id}`)
          .set('Authorization', `Bearer ${token}`)
          .send({ status: 'Ativa' })
          .expect(200);
        const today = zonedDateString(new Date());
        await Promise.all([
          scheduler.generateForDate(today, id),
          scheduler.generateForDate(today, id),
          request(app.getHttpServer())
            .patch(`/prescriptions/${id}`)
            .set('Authorization', `Bearer ${token}`)
            .send({ status: 'Pausada' })
            .expect(200),
        ]);
        expect(
          await prisma.doseEvent.count({
            where: { prescriptionId: id, status: 'pending' },
          }),
        ).toBe(0);
      }
    });

    it('generates a batch concurrently without duplicating doses or restoring a paused schedule', async () => {
      const marker = `batch-${suffix}`;
      await prisma.prescription.createMany({
        data: Array.from({ length: 200 }, (_, index) => ({
          drug: `${marker}-${index}`,
          residentId,
          dose: '1mg',
          frequency: '1x ao dia',
          times: ['08:00'],
          status: 'Ativa',
        })),
      });
      const prescriptions = await prisma.prescription.findMany({
        where: { residentId, drug: { startsWith: marker } },
        select: { id: true },
      });
      const ids = prescriptions.map((item) => item.id);
      const pausedId = ids[0];
      const scheduler = app.get(DoseSchedulerService);
      const today = zonedDateString(new Date());
      try {
        await Promise.all([
          scheduler.generateForDate(today),
          scheduler.generateForDate(today),
          request(app.getHttpServer())
            .patch(`/prescriptions/${pausedId}`)
            .set('Authorization', `Bearer ${token}`)
            .send({ status: 'Pausada' })
            .expect(200),
        ]);
        expect(
          await prisma.doseEvent.count({
            where: { prescriptionId: pausedId, status: 'pending' },
          }),
        ).toBe(0);
        const events = await prisma.doseEvent.findMany({
          where: { prescriptionId: { in: ids } },
          select: { prescriptionId: true, scheduledFor: true },
        });
        expect(events).toHaveLength(199);
        expect(
          new Set(
            events.map(
              (event) =>
                `${event.prescriptionId}:${event.scheduledFor.toISOString()}`,
            ),
          ).size,
        ).toBe(199);
      } finally {
        await prisma.prescription.deleteMany({ where: { id: { in: ids } } });
      }
    }, 60000);

    it('does not duplicate doses when concurrent instances generate the same schedule', async () => {
      const created = await createPrescription();
      const id = created.body.id as string;
      await prisma.doseEvent.deleteMany({ where: { prescriptionId: id } });
      const scheduler = app.get(DoseSchedulerService);
      const today = zonedDateString(new Date());
      await Promise.all([
        scheduler.generateForDate(today, id),
        scheduler.generateForDate(today, id),
        scheduler.generateForDate(today, id),
      ]);
      expect(
        await prisma.doseEvent.count({ where: { prescriptionId: id } }),
      ).toBe(1);
    });
  });

  it('updates only the authenticated user profile and audits the change', async () => {
    const token = await login(userEmail);
    const response = await request(app.getHttpServer())
      .patch('/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: '  Maria Silva  ', role: 'SUPER_ADMIN' })
      .expect(200);
    expect(response.body).toMatchObject({
      email: userEmail,
      role: 'USER',
      profile: { name: 'Maria Silva', initials: 'MS' },
    });
    expect(response.body).not.toHaveProperty('password');
    const fetched = await request(app.getHttpServer())
      .get('/users/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(fetched.body.profile.name).toBe('Maria Silva');
    await request(app.getHttpServer())
      .patch('/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: '  ' })
      .expect(400);
    const audit = await prisma.auditLog.findFirst({
      where: { actorEmail: userEmail, action: 'user.profile_update' },
    });
    expect(audit).not.toBeNull();
  });
});
