import { Injectable, NotFoundException } from '@nestjs/common';
import { PrescriptionsRepository } from './repositories/prescriptions.repository';

@Injectable()
export class PrescriptionService {
  constructor(private prescriptionsRepository: PrescriptionsRepository) {}

  async findAll() {
    const prescriptions = await this.prescriptionsRepository.findAll();
    return prescriptions.map(p => ({
      ...p,
      resident: p.resident.name, // Flatten for frontend
    }));
  }

  async findOne(id: string) {
    const prescription = await this.prescriptionsRepository.findById(id);
    if (!prescription) {
      throw new NotFoundException('Prescription not found');
    }
    return {
      ...prescription,
      resident: (prescription as any).resident.name,
    };
  }

  async create(data: any) {
    return this.prescriptionsRepository.create(data);
  }

  async update(id: string, data: any) {
    return this.prescriptionsRepository.update(id, data);
  }

  async remove(id: string) {
    return this.prescriptionsRepository.remove(id);
  }
}
