import { Injectable, NotFoundException } from '@nestjs/common';
import { ResidentsRepository } from './repositories/residents.repository';

@Injectable()
export class ResidentService {
  constructor(private residentsRepository: ResidentsRepository) {}

  async findAll() {
    const since = new Date(Date.now() - 30 * 86400000);
    const residents = await this.residentsRepository.findAllWithStats(since);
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
    const resident = await this.residentsRepository.findById(id);
    if (!resident) {
      throw new NotFoundException('Resident not found');
    }
    return resident;
  }

  async create(data: any) {
    return this.residentsRepository.create(data);
  }

  async update(id: string, data: any) {
    return this.residentsRepository.update(id, data);
  }

  async remove(id: string) {
    return this.residentsRepository.remove(id);
  }
}
