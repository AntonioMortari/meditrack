import { NotFoundException } from '@nestjs/common';
import { ResidentService, ageFromBirthDate } from './resident.service';

describe('ageFromBirthDate', () => {
  it('counts completed years only', () => {
    const now = new Date('2026-06-10T12:00:00Z');
    expect(ageFromBirthDate(new Date('1950-06-10T00:00:00Z'), now)).toBe(76);
    expect(ageFromBirthDate(new Date('1950-06-11T12:00:00Z'), now)).toBe(75);
  });

  it('uses the stored UTC birth date and the institution calendar around midnight', () => {
    const birthday = new Date('1950-06-10T00:00:00Z');
    expect(ageFromBirthDate(birthday, new Date('2026-06-10T02:59:59Z'))).toBe(
      75,
    );
    expect(ageFromBirthDate(birthday, new Date('2026-06-10T03:00:00Z'))).toBe(
      76,
    );
  });
});

describe('ResidentService', () => {
  const row = {
    id: 'r1',
    name: 'Ana',
    status: 'Em dia',
    age: 80,
    birthDate: null,
    prescriptions: [{ status: 'Ativa', times: ['08:00'] }],
    doseEvents: [{ status: 'confirmed' }, { status: 'late' }],
  };
  const setup = () => {
    const repo = {
      findPageWithStats: jest.fn().mockResolvedValue([row]),
      count: jest.fn().mockResolvedValue(1),
      countByStatus: jest.fn().mockResolvedValue({ 'Em dia': 1, Atrasado: 2 }),
      nextPending: jest.fn().mockResolvedValue([]),
      options: jest.fn().mockResolvedValue([{ id: 'r1', name: 'Ana' }]),
      findById: jest
        .fn()
        .mockResolvedValue({ id: 'r1', name: 'Ana', age: 80, birthDate: null }),
      create: jest.fn().mockResolvedValue({ id: 'r2' }),
      update: jest.fn().mockResolvedValue({ id: 'r1' }),
    } as any;
    return { repo, service: new ResidentService(repo) };
  };

  it('returns a page with derived per-resident fields and global stats', async () => {
    const { service, repo } = setup();
    const res = await service.findAll({
      page: 2,
      pageSize: 5,
      q: 'an',
      status: 'Em dia',
    });
    expect(repo.findPageWithStats).toHaveBeenCalledWith(
      expect.objectContaining({ q: 'an', status: 'Em dia', skip: 5, take: 5 }),
    );
    expect(res.items[0]).toMatchObject({ meds: 1, adherence: 50 });
    expect(res.items[0]).toHaveProperty('nextDose');
    expect(res.items[0]).not.toHaveProperty('prescriptions');
    expect(res.stats).toEqual({
      total: 3,
      byStatus: { 'Em dia': 1, Atrasado: 2 },
    });
  });

  it('findOne 404s when missing', async () => {
    const { service, repo } = setup();
    repo.findById.mockResolvedValue(null);
    await expect(service.findOne('x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('shows only actual pending dose events, not times implied by prescriptions', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-29T15:00:00Z'));
    try {
      const { service, repo } = setup();
      expect((await service.findAll()).items[0].nextDose).toBe(
        'Sem doses próximas',
      );
      repo.nextPending.mockResolvedValue([
        { residentId: 'r1', scheduledFor: new Date('2026-11-30T11:00:00Z') },
      ]);
      expect((await service.findAll()).items[0]).toMatchObject({
        nextDose: 'Amanhã, 08:00',
        nextDoseHint: 'ok',
      });
      repo.nextPending.mockResolvedValue([
        { residentId: 'r1', scheduledFor: new Date('2026-11-29T11:00:00Z') },
      ]);
      expect((await service.findAll()).items[0]).toMatchObject({
        nextDose: 'Atrasada, 08:00',
        nextDoseHint: 'late',
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it('persists clinical fields and derives age from birthDate', async () => {
    const { service, repo } = setup();
    await service.create({
      name: 'Ana',
      room: '1',
      birthDate: '1950-01-01',
      allergies: 'Dipirona',
      emergencyContact: 'Filho',
    });
    const arg = repo.create.mock.calls[0][0];
    expect(arg.birthDate).toBeInstanceOf(Date);
    expect(arg.age).toBeGreaterThanOrEqual(75);
    expect(arg.allergies).toBe('Dipirona');
    expect(arg.emergencyContact).toBe('Filho');
  });

  it('derives initials from the name when the client omits them', async () => {
    const { service, repo } = setup();
    await service.create({
      name: 'maria aparecida silva',
      room: '1',
      age: 70,
    });
    expect(repo.create.mock.calls[0][0].initials).toBe('MA');
  });

  it('clears birthDate when null is sent on update, without touching age', async () => {
    const { service, repo } = setup();
    await service.update('r1', { birthDate: null });
    const arg = repo.update.mock.calls[0][1];
    expect(arg.birthDate).toBeNull();
    expect(arg).not.toHaveProperty('age');
  });

  it('shows a live age when the resident has a birth date', async () => {
    const { service, repo } = setup();
    repo.findById.mockResolvedValue({
      id: 'r1',
      age: 1,
      birthDate: new Date('1950-01-01'),
    });
    expect((await service.findOne('r1')).age).toBeGreaterThanOrEqual(75);
  });
});
