import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infra/database/prisma.service';
import { Prisma, Professional } from '@prisma/client';

@Injectable()
export class ProfessionalsRepository {
  constructor(private prisma: PrismaService) {}

  async create(data: Prisma.ProfessionalCreateInput): Promise<Professional> {
    return this.prisma.professional.create({ data });
  }

  async findAll(): Promise<Professional[]> {
    return this.prisma.professional.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async findById(id: string): Promise<Professional | null> {
    return this.prisma.professional.findUnique({ where: { id } });
  }

  async update(id: string, data: Prisma.ProfessionalUpdateInput): Promise<Professional> {
    return this.prisma.professional.update({ where: { id }, data });
  }

  async remove(id: string): Promise<Professional> {
    return this.prisma.professional.delete({ where: { id } });
  }
}
