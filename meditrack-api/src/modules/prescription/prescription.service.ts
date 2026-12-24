import { Injectable, NotFoundException } from '@nestjs/common';
import { PrescriptionsRepository } from './repositories/prescriptions.repository';
import { paginated, resolvePage } from '../../shared/pagination/pagination';
import { DoseSchedulerService } from '../doses/dose-scheduler.service';
import { ListPrescriptionsQueryDto } from './dto/list-prescriptions-query.dto';
import { PrismaService } from '../../infra/database/prisma.service';

@Injectable()
export class PrescriptionService {
  constructor(
    private prescriptionsRepository: PrescriptionsRepository,
    private doseScheduler: DoseSchedulerService,
    private prisma: PrismaService,
  ) {}

  async findAll(query: ListPrescriptionsQueryDto = {}) {
    const { page, pageSize, skip, take } = resolvePage(query);
    const filter = {
      q: query.q,
      status: query.status,
      residentId: query.residentId,
    };
    const [rows, total, stats] = await Promise.all([
      this.prescriptionsRepository.findPage({ ...filter, skip, take }),
      this.prescriptionsRepository.count(filter),
      this.prescriptionsRepository.stats(),
    ]);
    // Flatten the resident name for the frontend.
    const items = rows.map((p) => ({ ...p, resident: p.resident.name }));
    return { ...paginated(items, total, page, pageSize), stats };
  }

  /** Distinct drug names, used by report filters. */
  drugs() {
    return this.prescriptionsRepository.distinctDrugs();
  }

  async findOne(id: string) {
    const found = await this.prescriptionsRepository.findById(id);
    if (!found) {
      throw new NotFoundException('Prescription not found');
    }
    return { ...found, resident: found.resident.name };
  }

  // Every write re-syncs the prescription's scheduled doses (today and tomorrow).
  async create(data: any) {
    return this.prisma.$transaction(async (tx) => {
      const created = await this.prescriptionsRepository.create(data, tx);
      await this.doseScheduler.syncPrescription(created.id, new Date(), tx, [
        created.residentId,
      ]);
      return created;
    });
  }

  async update(id: string, data: any) {
    return this.prisma.$transaction(async (tx) => {
      const previous = await tx.$queryRaw<
        Array<{ residentId: string }>
      >`SELECT "residentId" FROM "Prescription" WHERE id = ${id} FOR UPDATE`;
      const updated = await this.prescriptionsRepository.update(id, data, tx);
      await this.doseScheduler.syncPrescription(
        id,
        new Date(),
        tx,
        [previous[0]?.residentId, updated.residentId].filter(
          (value): value is string => !!value,
        ),
      );
      return updated;
    });
  }

  async remove(id: string) {
    return this.prisma.$transaction(async (tx) => {
      const removed = await this.prescriptionsRepository.remove(id, tx);
      await this.doseScheduler.syncPrescription(id, new Date(), tx, [
        removed.residentId,
      ]);
      return removed;
    });
  }
}
