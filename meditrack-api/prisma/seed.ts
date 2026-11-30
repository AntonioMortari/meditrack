import * as dotenv from 'dotenv';
dotenv.config();

import { PrismaClient, Role } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';
import { addDays, zonedDateString, zonedTimeToUtc } from '../src/shared/time';

const connectionString = `${process.env.DATABASE_URL}`;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const AVATARS = [
  'bg-gradient-to-br from-primary to-info text-primary-foreground',
  'bg-warning-soft text-warning-foreground',
  'bg-accent text-accent-foreground',
  'bg-primary-soft text-primary',
  'bg-success-soft text-success',
  'bg-info-soft text-info',
];

function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function pick<T>(arr: T[], i: number): T {
  return arr[i % arr.length];
}

async function main() {
  // Container start-up must not wipe existing data.
  if (process.env.SEED_ONLY_IF_EMPTY === 'true' && (await prisma.resident.count()) > 0) {
    console.log('Database already has data, skipping seed.');
    return;
  }

  // Reset domain data (idempotent). Users/admins are upserted, not wiped.
  await prisma.doseEvent.deleteMany();
  await prisma.prescription.deleteMany();
  await prisma.resident.deleteMany();
  await prisma.professional.deleteMany();

  const hashedPassword = await bcrypt.hash('admin123', 10);

  const superAdmin = await prisma.user.upsert({
    where: { email: 'superadmin@meditrack.com' },
    update: {},
    create: {
      email: 'superadmin@meditrack.com',
      password: hashedPassword,
      role: Role.SUPER_ADMIN,
      profile: {
        create: {
          name: 'Paula Gonçalves',
          initials: 'PG',
          avatarCls: 'bg-gradient-to-br from-primary to-info text-primary-foreground',
        },
      },
    },
  });

  await prisma.user.upsert({
    where: { email: 'admin@meditrack.com' },
    update: {},
    create: {
      email: 'admin@meditrack.com',
      password: hashedPassword,
      role: Role.ADMIN,
      profile: {
        create: {
          name: 'Carlos Mendes',
          initials: 'CM',
          avatarCls: 'bg-info-soft text-info',
        },
      },
    },
  });

  // Residents — adherenceTarget drives the dose-event status sampling.
  const residentsData = [
    { name: 'Maria Aparecida Silva', condition: 'Hipertensão e Diabetes', room: '12', age: 78, status: 'Em dia', adherenceTarget: 0.96 },
    { name: 'Antônio Carlos Lima', condition: 'Hipertensão', room: '3', age: 75, status: 'Atrasado', adherenceTarget: 0.72 },
    { name: 'Rosa Lima', condition: 'Refluxo gastroesofágico', room: '8', age: 82, status: 'Programado', adherenceTarget: 0.65 },
    { name: 'João Almeida', condition: 'Insuficiência cardíaca', room: '105', age: 80, status: 'Em dia', adherenceTarget: 0.92 },
    { name: 'Norma Ribeiro', condition: 'Osteoporose', room: '110', age: 84, status: 'Em dia', adherenceTarget: 0.89 },
    { name: 'José Ferreira', condition: 'Diabetes tipo 2', room: '205', age: 71, status: 'Em dia', adherenceTarget: 1.0 },
    { name: 'Gertrudes Sousa', condition: 'Demência leve', room: '108', age: 88, status: 'Programado', adherenceTarget: 0.87 },
    { name: 'Carlos Eduardo Pinto', condition: 'DPOC', room: '201', age: 69, status: 'Pausado', adherenceTarget: 0.86 },
  ];

  const residents = [];
  for (let i = 0; i < residentsData.length; i++) {
    const r = residentsData[i];
    const created = await prisma.resident.create({
      data: {
        name: r.name,
        initials: initialsOf(r.name),
        condition: r.condition,
        room: r.room,
        age: r.age,
        status: r.status,
        avatarCls: pick(AVATARS, i),
      },
    });
    residents.push({ ...created, adherenceTarget: r.adherenceTarget });
  }

  const professionalsData = [
    { name: 'Carla Nunes', role: 'Enfermeira', registry: 'COREN-SP 123456', email: 'carla.nunes@meditrack.com', phone: '(11) 98888-1111' },
    { name: 'Júlia Santos', role: 'Enfermeira', registry: 'COREN-SP 234567', email: 'julia.santos@meditrack.com', phone: '(11) 98888-2222' },
    { name: 'Pedro Alves', role: 'Cuidador', registry: '—', email: 'pedro.alves@meditrack.com', phone: '(11) 98888-3333' },
    { name: 'Ana Beatriz', role: 'Cuidadora', registry: '—', email: 'ana.beatriz@meditrack.com', phone: '(11) 98888-4444' },
    { name: 'Dr. Ricardo Lopes', role: 'Médico Geriatra', registry: 'CRM-SP 98765', email: 'ricardo.lopes@meditrack.com', phone: '(11) 98888-5555' },
  ];
  for (const p of professionalsData) {
    await prisma.professional.create({
      data: {
        name: p.name,
        role: p.role,
        initials: initialsOf(p.name.replace(/^Dr\.?\s*/, '')),
        registry: p.registry,
        email: p.email,
        phone: p.phone,
        active: true,
      },
    });
  }

  const drugCatalog = [
    { drug: 'Losartana', dose: '50mg', frequency: '2x ao dia', times: ['08:00', '20:00'], drugIcon: 'pill' },
    { drug: 'Metformina', dose: '850mg', frequency: '2x ao dia', times: ['08:00', '19:00'], drugIcon: 'medication' },
    { drug: 'Omeprazol', dose: '20mg', frequency: '1x ao dia', times: ['07:00'], drugIcon: 'pill' },
    { drug: 'Sinvastatina', dose: '20mg', frequency: '1x ao dia', times: ['21:00'], drugIcon: 'pill' },
    { drug: 'Insulina NPH', dose: '10UI', frequency: '2x ao dia', times: ['07:30', '18:30'], drugIcon: 'vaccines' },
    { drug: 'Donepezila', dose: '5mg', frequency: '1x ao dia', times: ['09:00'], drugIcon: 'medication' },
    { drug: 'Furosemida', dose: '40mg', frequency: '1x ao dia', times: ['08:30'], drugIcon: 'pill' },
  ];

  const prescriptions: { id: string; residentId: string; times: string[]; adherenceTarget: number; residentStatus: string }[] = [];
  for (let i = 0; i < residents.length; i++) {
    const resident = residents[i];
    const count = 1 + (i % 3);
    for (let j = 0; j < count; j++) {
      const d = pick(drugCatalog, i + j);
      const created = await prisma.prescription.create({
        data: {
          drug: d.drug,
          drugIcon: d.drugIcon,
          dose: d.dose,
          frequency: d.frequency,
          times: d.times,
          status: resident.status === 'Pausado' ? 'Pausada' : 'Ativa',
          residentId: resident.id,
          startDate: new Date(Date.now() - 60 * 86400000),
        },
      });
      prescriptions.push({
        id: created.id,
        residentId: resident.id,
        times: d.times,
        adherenceTarget: resident.adherenceTarget,
        residentStatus: resident.status,
      });
    }
  }

  const now = new Date();
  const todayStr = zonedDateString(now);
  let eventCount = 0;
  const doseRows: any[] = [];

  for (const presc of prescriptions) {
    for (let dayOffset = 30; dayOffset >= 0; dayOffset--) {
      const dayStr = addDays(todayStr, -dayOffset);
      for (const time of presc.times) {
        // Wall-clock time in the institution's time zone, so seed doses match the scheduler's.
        const scheduledFor = zonedTimeToUtc(dayStr, time);

        let status = 'pending';
        let administeredAt: Date | null = null;

        // Residents seeded as "Atrasado" keep today's already-due doses unregistered (they really are overdue).
        const keepOverdue = dayOffset === 0 && presc.residentStatus === 'Atrasado';
        if (scheduledFor.getTime() <= now.getTime() && !keepOverdue) {
          const roll = Math.random();
          if (roll < presc.adherenceTarget) {
            // confirmed, possibly slightly late
            const lateRoll = Math.random();
            if (lateRoll < 0.1) {
              status = 'late';
              administeredAt = new Date(scheduledFor.getTime() + (20 + Math.floor(Math.random() * 70)) * 60000);
            } else {
              status = 'confirmed';
              administeredAt = new Date(scheduledFor.getTime() + Math.floor(Math.random() * 10) * 60000);
            }
          } else {
            status = 'skipped';
          }
        }

        doseRows.push({
          scheduledFor,
          status,
          administeredAt,
          prescriptionId: presc.id,
          residentId: presc.residentId,
        });
        eventCount++;
      }
    }
  }

  for (let i = 0; i < doseRows.length; i += 500) {
    await prisma.doseEvent.createMany({ data: doseRows.slice(i, i + 500) });
  }

  console.log({
    superAdmin: superAdmin.email,
    residents: residents.length,
    professionals: professionalsData.length,
    prescriptions: prescriptions.length,
    doseEvents: eventCount,
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
