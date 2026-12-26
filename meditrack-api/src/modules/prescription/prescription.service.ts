import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrescriptionsRepository } from './repositories/prescriptions.repository';
import { paginated, resolvePage } from '../../shared/pagination/pagination';
import { DoseSchedulerService } from '../doses/dose-scheduler.service';
import { ListPrescriptionsQueryDto } from './dto/list-prescriptions-query.dto';
import { zonedDateString } from '../../shared/time';

function validatePeriod(
  start: Date | string,
  end: Date | string | null | undefined,
) {
  if (
    end &&
    zonedDateString(new Date(end)) < zonedDateString(new Date(start))
  ) {
    throw new BadRequestException(
      'A data de fim não pode ser anterior ao início.',
    );
  }
}

@Injectable()
export class PrescriptionService {
  constructor(
    private prescriptionsRepository: PrescriptionsRepository,
    private doseScheduler: DoseSchedulerService,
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
    validatePeriod(data.startDate ?? new Date(), data.endDate);
    const created = await this.prescriptionsRepository.create(data);
    await this.doseScheduler.syncPrescription(created.id);
    return created;
  }

  async update(id: string, data: any) {
    if (data.startDate !== undefined || data.endDate !== undefined) {
      const current = await this.prescriptionsRepository.findById(id);
      if (!current) throw new NotFoundException('Prescription not found');
      validatePeriod(
        data.startDate ?? current.startDate,
        data.endDate === undefined ? current.endDate : data.endDate,
      );
    }
    const updated = await this.prescriptionsRepository.update(id, data);
    await this.doseScheduler.syncPrescription(id);
    return updated;
  }

  async remove(id: string) {
    const removed = await this.prescriptionsRepository.remove(id);
    await this.doseScheduler.syncPrescription(id);
    return removed;
  }
}
