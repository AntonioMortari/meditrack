import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infra/database/prisma.service';
import { Prisma, Resident } from '@prisma/client';

@Injectable()
export class ResidentsRepository {
  constructor(private prisma: PrismaService) {}

  async create(data: Prisma.ResidentCreateInput): Promise<Resident> {
    return this.prisma.resident.create({ data });
  }

  async findAll(): Promise<Resident[]> {
    return this.prisma.resident.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async findAllWithStats(since: Date) {
    return this.prisma.resident.findMany({
      orderBy: { name: 'asc' },
      include: {
        prescriptions: {
          select: { status: true, times: true },
        },
        doseEvents: {
          where: { scheduledFor: { gte: since }, status: { not: 'pending' } },
          select: { status: true },
        },
      },
    });
  }

  async findById(id: string): Promise<Resident | null> {
    return this.prisma.resident.findUnique({ where: { id } });
  }

  async update(id: string, data: Prisma.ResidentUpdateInput): Promise<Resident> {
    return this.prisma.resident.update({ where: { id }, data });
  }

  async remove(id: string): Promise<Resident> {
    return this.prisma.resident.delete({ where: { id } });
  }
}
