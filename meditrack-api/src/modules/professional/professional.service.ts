import { Injectable, NotFoundException } from '@nestjs/common';
import { ProfessionalsRepository } from './repositories/professionals.repository';
import { paginated, resolvePage } from '../../shared/pagination/pagination';
import { ListProfessionalsQueryDto } from './dto/list-professionals-query.dto';

@Injectable()
export class ProfessionalService {
  constructor(private professionalsRepository: ProfessionalsRepository) {}

  async findAll(query: ListProfessionalsQueryDto = {}) {
    const { page, pageSize, skip, take } = resolvePage(query);
    const [items, total, stats] = await Promise.all([
      this.professionalsRepository.findPage({
        q: query.q,
        group: query.group,
        skip,
        take,
      }),
      this.professionalsRepository.count({ q: query.q, group: query.group }),
      this.professionalsRepository.stats(),
    ]);
    return { ...paginated(items, total, page, pageSize), stats };
  }

  async findOne(id: string) {
    const professional = await this.professionalsRepository.findById(id);
    if (!professional) {
      throw new NotFoundException('Professional not found');
    }
    return professional;
  }

  async create(data: any) {
    if (!data.initials && data.name) {
      data.initials = data.name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p: string) => p[0]?.toUpperCase() ?? '')
        .join('');
    }
    const created = await this.professionalsRepository.create(data);
    return created;
  }

  async update(id: string, data: any) {
    const updated = await this.professionalsRepository.update(id, data);
    return updated;
  }

  async remove(id: string) {
    const removed = await this.professionalsRepository.remove(id);
    return removed;
  }
}
