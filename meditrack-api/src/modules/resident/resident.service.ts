import { Injectable, NotFoundException } from '@nestjs/common';
import { ResidentsRepository } from './repositories/residents.repository';
import { CacheService } from '../../infra/cache/cache.service';
import { CacheKeys, CachePrefix, CacheTtl } from '../../infra/cache/cache-keys';

@Injectable()
export class ResidentService {
  constructor(
    private residentsRepository: ResidentsRepository,
    private cache: CacheService,
  ) {}

  // Prescriptions and dose events embed resident data (and are removed by cascade),
  // so any resident write also invalidates them and the reports built on top.
  private async invalidate(id?: string) {
    await this.cache.del(CacheKeys.residentsStats, ...(id ? [CacheKeys.resident(id)] : []));
    await this.cache.delByPrefix(CachePrefix.prescriptions);
    await this.cache.delByPrefix(CachePrefix.reports);
  }

  async findAll() {
    // Cache only the expensive query; fields that depend on the current time
    // (nextDose) are derived on every request below.
    const residents =
      (await this.cache.getOrSet(CacheKeys.residentsStats, CacheTtl.residentsStats, () => {
        const since = new Date(Date.now() - 30 * 86400000);
        return this.residentsRepository.findAllWithStats(since);
      })) ?? [];
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();

    return residents.map((r) => {
      const active = r.prescriptions.filter((p) => p.status === 'Ativa');
      const meds = active.length;

      const due = r.doseEvents;
      const confirmed = due.filter((e) => e.status === 'confirmed').length;
      const adherence = due.length ? Math.round((confirmed / due.length) * 100) : 0;

      // Next dose: earliest upcoming time today among active prescriptions
      const times = active
        .flatMap((p) => p.times)
        .map((t) => {
          const [h, m] = t.split(':').map(Number);
          return { label: t, minutes: h * 60 + (m || 0) };
        })
        .sort((a, b) => a.minutes - b.minutes);

      let nextDose = 'Sem doses';
      let nextDoseHint: 'late' | 'ok' | 'scheduled' = 'scheduled';
      if (times.length) {
        const upcoming = times.find((t) => t.minutes >= nowMinutes);
        if (upcoming) {
          nextDose = `Hoje, ${upcoming.label}`;
          nextDoseHint = 'scheduled';
        } else {
          nextDose = `Amanhã, ${times[0].label}`;
          nextDoseHint = 'ok';
        }
      }
      if (r.status === 'Atrasado') {
        nextDose = times.length ? `Atrasada, ${times[0].label}` : nextDose;
        nextDoseHint = 'late';
      }

      const { prescriptions, doseEvents, ...rest } = r as any;
      return { ...rest, meds, adherence, nextDose, nextDoseHint };
    });
  }

  async findOne(id: string) {
    const resident = await this.cache.getOrSet(CacheKeys.resident(id), CacheTtl.list, () =>
      this.residentsRepository.findById(id),
    );
    if (!resident) {
      throw new NotFoundException('Resident not found');
    }
    return resident;
  }

  async create(data: any) {
    const created = await this.residentsRepository.create(data);
    await this.invalidate();
    return created;
  }

  async update(id: string, data: any) {
    const updated = await this.residentsRepository.update(id, data);
    await this.invalidate(id);
    return updated;
  }

  async remove(id: string) {
    const removed = await this.residentsRepository.remove(id);
    await this.invalidate(id);
    return removed;
  }
}
