import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infra/database/prisma.service';
import { Prisma, Prescription } from '@prisma/client';

@Injectable()
export class PrescriptionsRepository {
  constructor(private prisma: PrismaService) {}

  async create(data: Prisma.PrescriptionUncheckedCreateInput): Promise<Prescription> {
    return this.prisma.prescription.create({ data });
  }

  async findAll(): Promise<(Prescription & { resident: { name: string } })[]> {
    return this.prisma.prescription.findMany({
      include: {
        resident: {
          select: {
            name: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string): Promise<Prescription | null> {
    return this.prisma.prescription.findUnique({
      where: { id },
      include: {
        resident: {
          select: {
            name: true,
          },
        },
      },
    });
  }

  async update(id: string, data: Prisma.PrescriptionUncheckedUpdateInput): Promise<Prescription> {
    return this.prisma.prescription.update({ where: { id }, data });
  }

  async remove(id: string): Promise<Prescription> {
    return this.prisma.prescription.delete({ where: { id } });
  }
}
