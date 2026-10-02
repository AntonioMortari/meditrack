import { Injectable, NotFoundException } from '@nestjs/common';
import { PrescriptionsRepository } from './repositories/prescriptions.repository';
import { CacheService } from '../../infra/cache/cache.service';
import { CacheKeys, CachePrefix, CacheTtl } from '../../infra/cache/cache-keys';

@Injectable()
export class PrescriptionService {
  constructor(
    private prescriptionsRepository: PrescriptionsRepository,
    private cache: CacheService,
  ) {}

  // Also feeds resident stats (meds count, times) and the reports (drug filter, dose events).
  private async invalidate(id?: string) {
    await this.cache.del(
      CacheKeys.prescriptionsList,
      CacheKeys.residentsStats,
      ...(id ? [CacheKeys.prescription(id)] : []),
    );
    await this.cache.delByPrefix(CachePrefix.reports);
  }

  async findAll() {
    return this.cache.getOrSet(CacheKeys.prescriptionsList, CacheTtl.prescriptions, async () => {
      const prescriptions = await this.prescriptionsRepository.findAll();
      return prescriptions.map(p => ({
        ...p,
        resident: p.resident.name, // Flatten for frontend
      }));
    });
  }

  async findOne(id: string) {
    const prescription = await this.cache.getOrSet(
      CacheKeys.prescription(id),
      CacheTtl.prescriptions,
      async () => {
        const found = await this.prescriptionsRepository.findById(id);
        return found && { ...found, resident: (found as any).resident.name };
      },
    );
    if (!prescription) {
      throw new NotFoundException('Prescription not found');
    }
    return prescription;
  }

  async create(data: any) {
    const created = await this.prescriptionsRepository.create(data);
    await this.invalidate();
    return created;
  }

  async update(id: string, data: any) {
    const updated = await this.prescriptionsRepository.update(id, data);
    await this.invalidate(id);
    return updated;
  }

  async remove(id: string) {
    const removed = await this.prescriptionsRepository.remove(id);
    await this.invalidate(id);
    return removed;
  }
}
