import { Injectable, NotFoundException } from '@nestjs/common';
import { ProfessionalsRepository } from './repositories/professionals.repository';
import { CacheService } from '../../infra/cache/cache.service';
import { CacheKeys, CacheTtl } from '../../infra/cache/cache-keys';

@Injectable()
export class ProfessionalService {
  constructor(
    private professionalsRepository: ProfessionalsRepository,
    private cache: CacheService,
  ) {}

  private async invalidate(id?: string) {
    await this.cache.del(CacheKeys.professionalsList, ...(id ? [CacheKeys.professional(id)] : []));
  }

  async findAll() {
    return this.cache.getOrSet(CacheKeys.professionalsList, CacheTtl.list, () =>
      this.professionalsRepository.findAll(),
    );
  }

  async findOne(id: string) {
    const professional = await this.cache.getOrSet(CacheKeys.professional(id), CacheTtl.list, () =>
      this.professionalsRepository.findById(id),
    );
    if (!professional) {
      throw new NotFoundException('Professional not found');
    }
    return professional;
  }

  async create(data: any) {
    // Basic initials calculation if not provided
    if (!data.initials && data.name) {
      data.initials = data.name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p: string) => p[0]?.toUpperCase() ?? "")
        .join("");
    }
    const created = await this.professionalsRepository.create(data);
    await this.invalidate();
    return created;
  }

  async update(id: string, data: any) {
    const updated = await this.professionalsRepository.update(id, data);
    await this.invalidate(id);
    return updated;
  }

  async remove(id: string) {
    const removed = await this.professionalsRepository.remove(id);
    await this.invalidate(id);
    return removed;
  }
}
