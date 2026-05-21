import { Injectable, NotFoundException } from '@nestjs/common';
import { ProfessionalsRepository } from './repositories/professionals.repository';

@Injectable()
export class ProfessionalService {
  constructor(private professionalsRepository: ProfessionalsRepository) {}

  async findAll() {
    return this.professionalsRepository.findAll();
  }

  async findOne(id: string) {
    const professional = await this.professionalsRepository.findById(id);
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
    return this.professionalsRepository.create(data);
  }

  async update(id: string, data: any) {
    return this.professionalsRepository.update(id, data);
  }

  async remove(id: string) {
    return this.professionalsRepository.remove(id);
  }
}
