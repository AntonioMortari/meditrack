import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infra/database/prisma.service';
import { InstitutionDto } from './institution.dto';

@Injectable()
export class InstitutionService {
  constructor(private readonly prisma: PrismaService) {}
  get() {
    return this.prisma.institution.findUnique({ where: { id: 'default' } });
  }
  save(dto: InstitutionDto) {
    const data = {
      name: dto.name.trim(),
      email: dto.email?.trim() || null,
      phone: dto.phone?.trim() || null,
      address: dto.address?.trim() || null,
    };
    return this.prisma.institution.upsert({
      where: { id: 'default' },
      create: data,
      update: data,
    });
  }
}
