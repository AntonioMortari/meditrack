import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infra/database/prisma.service';
import { Prisma, Prescription } from '@prisma/client';

interface ListFilter {
  q?: string;
  status?: string;
  residentId?: string;
}

function buildWhere({
  q,
  status,
  residentId,
}: ListFilter): Prisma.PrescriptionWhereInput {
  const and: Prisma.PrescriptionWhereInput[] = [];
  const term = q?.trim();
  if (term) {
    and.push({
      OR: [
        { drug: { contains: term, mode: 'insensitive' } },
        { dose: { contains: term, mode: 'insensitive' } },
        { frequency: { contains: term, mode: 'insensitive' } },
        { resident: { name: { contains: term, mode: 'insensitive' } } },
      ],
    });
  }
  if (status) and.push({ status });
  if (residentId) and.push({ residentId });
  return and.length ? { AND: and } : {};
}

@Injectable()
export class PrescriptionsRepository {
  constructor(private prisma: PrismaService) {}

  async create(
    data: Prisma.PrescriptionUncheckedCreateInput,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<Prescription> {
    return tx.prescription.create({ data });
  }

  async findPage(
    filter: ListFilter & { skip: number; take: number },
  ): Promise<(Prescription & { resident: { name: string } })[]> {
    return this.prisma.prescription.findMany({
      where: buildWhere(filter),
      include: { resident: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      skip: filter.skip,
      take: filter.take,
    });
  }

  async count(filter: ListFilter): Promise<number> {
    return this.prisma.prescription.count({ where: buildWhere(filter) });
  }

  /** Whole-base numbers for the header cards, independent of the list filters. */
  async stats() {
    const [total, active, drugs, residents] = await Promise.all([
      this.prisma.prescription.count(),
      this.prisma.prescription.count({ where: { status: 'Ativa' } }),
      this.prisma.prescription.groupBy({ by: ['drug'] }),
      this.prisma.prescription.groupBy({ by: ['residentId'] }),
    ]);
    return {
      total,
      active,
      uniqueDrugs: drugs.length,
      uniqueResidents: residents.length,
    };
  }

  async distinctDrugs(): Promise<string[]> {
    const rows = await this.prisma.prescription.findMany({
      select: { drug: true },
      distinct: ['drug'],
      orderBy: { drug: 'asc' },
    });
    return rows.map((r) => r.drug);
  }

  async findById(id: string) {
    return this.prisma.prescription.findUnique({
      where: { id },
      include: { resident: { select: { name: true } } },
    });
  }

  async update(
    id: string,
    data: Prisma.PrescriptionUncheckedUpdateInput,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<Prescription> {
    return tx.prescription.update({ where: { id }, data });
  }

  async remove(
    id: string,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<Prescription> {
    return tx.prescription.delete({ where: { id } });
  }
}
