import { Injectable, NotFoundException } from '@nestjs/common';
import { ResidentsRepository } from './repositories/residents.repository';
import { paginated, resolvePage } from '../../shared/pagination/pagination';
import { CreateResidentDto } from './dto/create-resident.dto';
import { UpdateResidentDto } from './dto/update-resident.dto';
import { ListResidentsQueryDto } from './dto/list-residents-query.dto';
import {
  addDays,
  APP_TIMEZONE,
  dayRange,
  zonedDateString,
} from '../../shared/time';
import { isOverdue } from '../doses/dose-rules';

export function ageFromBirthDate(birthDate: Date, now = new Date()): number {
  // Birth dates are stored as UTC dates, while "today" is the institution's calendar day.
  const [year, month, day] = zonedDateString(now).split('-').map(Number);
  let age = year - birthDate.getUTCFullYear();
  const m = month - (birthDate.getUTCMonth() + 1);
  if (m < 0 || (m === 0 && day < birthDate.getUTCDate())) age--;
  return Math.max(0, age);
}

export function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

/** Turns the DTO into Prisma input: parses `birthDate` and keeps `age` consistent with it. */
function toPersistence(data: CreateResidentDto | UpdateResidentDto) {
  const { birthDate, ...rest } = data;
  const out: Record<string, unknown> = { ...rest };
  if (birthDate !== undefined) {
    if (birthDate === null || birthDate === '') {
      out.birthDate = null;
    } else {
      const parsed = new Date(birthDate);
      out.birthDate = parsed;
      out.age = ageFromBirthDate(parsed);
    }
  }
  return out;
}

@Injectable()
export class ResidentService {
  constructor(private residentsRepository: ResidentsRepository) {}

  /** Age shown to clients follows the birth date when there is one. */
  private withLiveAge<T extends { birthDate: Date | null; age: number }>(
    r: T,
  ): T {
    return r.birthDate ? { ...r, age: ageFromBirthDate(r.birthDate) } : r;
  }

  async findAll(query: ListResidentsQueryDto = {}) {
    const { page, pageSize, skip, take } = resolvePage(query);
    const filter = { q: query.q, status: query.status };
    const since = new Date(Date.now() - 30 * 86400000);

    const [residents, total, byStatus] = await Promise.all([
      this.residentsRepository.findPageWithStats({
        ...filter,
        since,
        skip,
        take,
      }),
      this.residentsRepository.count(filter),
      this.residentsRepository.countByStatus(),
    ]);
    const now = new Date();
    const today = zonedDateString(now);
    const tomorrow = addDays(today, 1);
    const nextEvents = await this.residentsRepository.nextPending(
      residents.map((r) => r.id),
      dayRange(tomorrow).end,
    );
    const nextByResident = new Map(
      nextEvents.map((event) => [event.residentId, event]),
    );

    const items = residents.map((r) => {
      const active = r.prescriptions.filter((p) => p.status === 'Ativa');
      const meds = active.length;

      const due = r.doseEvents;
      const confirmed = due.filter((e) => e.status === 'confirmed').length;
      const adherence = due.length
        ? Math.round((confirmed / due.length) * 100)
        : 0;

      // Use actual pending events: weekly and as-needed prescriptions do not imply a daily dose.
      const next = nextByResident.get(r.id);
      let nextDose = 'Sem doses próximas';
      let nextDoseHint: 'late' | 'ok' | 'scheduled' = 'scheduled';
      if (next) {
        const at = next.scheduledFor;
        const time = new Intl.DateTimeFormat('pt-BR', {
          timeZone: APP_TIMEZONE,
          hour: '2-digit',
          minute: '2-digit',
        }).format(at);
        const day = zonedDateString(at);
        const dateLabel =
          day < today ? `${day.slice(8, 10)}/${day.slice(5, 7)} ` : '';
        if (isOverdue('pending', at, now)) {
          nextDose = `Atrasada, ${dateLabel}${time}`;
          nextDoseHint = 'late';
        } else if (day === tomorrow) {
          nextDose = `Amanhã, ${time}`;
          nextDoseHint = 'ok';
        } else if (day < today) {
          nextDose = `${dateLabel}${time}`;
        } else {
          nextDose = `Hoje, ${time}`;
        }
      }

      const { prescriptions, doseEvents, ...rest } = r;
      return {
        ...this.withLiveAge(rest),
        meds,
        adherence,
        nextDose,
        nextDoseHint,
      };
    });

    const allCount = Object.values(byStatus).reduce((a, b) => a + b, 0);
    return {
      ...paginated(items, total, page, pageSize),
      stats: { total: allCount, byStatus },
    };
  }

  /** Lightweight id/name list for selects. */
  options() {
    return this.residentsRepository.options();
  }

  async findOne(id: string) {
    const resident = await this.residentsRepository.findById(id);
    if (!resident) {
      throw new NotFoundException('Resident not found');
    }
    return this.withLiveAge(resident);
  }

  create(data: CreateResidentDto) {
    // `initials` is required by the schema but optional in the DTO: derive it instead of failing with a 500.
    const input = toPersistence({
      ...data,
      initials: data.initials || initialsOf(data.name),
    });
    return this.residentsRepository.create(input as any);
  }

  update(id: string, data: UpdateResidentDto) {
    return this.residentsRepository.update(id, toPersistence(data));
  }

  remove(id: string) {
    return this.residentsRepository.remove(id);
  }
}
