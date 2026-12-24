import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infra/database/prisma.service';
import { Prisma, Resident } from '@prisma/client';

interface ListFilter {
  q?: string;
  status?: string;
}

function buildWhere({ q, status }: ListFilter): Prisma.ResidentWhereInput {
  const and: Prisma.ResidentWhereInput[] = [];
  const term = q?.trim();
  if (term) {
    and.push({
      OR: [
        { name: { contains: term, mode: 'insensitive' } },
        { room: { contains: term, mode: 'insensitive' } },
        { condition: { contains: term, mode: 'insensitive' } },
      ],
    });
  }
  if (status) and.push({ status });
  return and.length ? { AND: and } : {};
}

@Injectable()
export class ResidentsRepository {
  constructor(private prisma: PrismaService) {}

  async create(data: Prisma.ResidentCreateInput): Promise<Resident> {
    return this.prisma.resident.create({ data });
  }

  async findPageWithStats(
    filter: ListFilter & { since: Date; skip: number; take: number },
  ) {
    return this.prisma.resident.findMany({
      where: buildWhere(filter),
      orderBy: { name: 'asc' },
      skip: filter.skip,
      take: filter.take,
      include: {
        prescriptions: {
          select: { status: true, times: true },
        },
        doseEvents: {
          where: {
            scheduledFor: { gte: filter.since },
            status: { not: 'pending' },
          },
          select: { status: true },
        },
      },
    });
  }

  async count(filter: ListFilter): Promise<number> {
    return this.prisma.resident.count({ where: buildWhere(filter) });
  }

  /** Earliest actual pending event per resident, through the end of tomorrow. */
  async nextPending(residentIds: string[], until: Date) {
    if (!residentIds.length) return [];
    return this.prisma.doseEvent.findMany({
      where: {
        residentId: { in: residentIds },
        status: 'pending',
        scheduledFor: { lt: until },
      },
      select: { residentId: true, scheduledFor: true },
      orderBy: { scheduledFor: 'asc' },
      distinct: ['residentId'],
    });
  }

  async countByStatus(): Promise<Record<string, number>> {
    const groups = await this.prisma.resident.groupBy({
      by: ['status'],
      _count: { _all: true },
    });
    return Object.fromEntries(groups.map((g) => [g.status, g._count._all]));
  }

  async options(): Promise<{ id: string; name: string }[]> {
    return this.prisma.resident.findMany({
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  async findById(id: string): Promise<Resident | null> {
    return this.prisma.resident.findUnique({ where: { id } });
  }

  async update(
    id: string,
    data: Prisma.ResidentUpdateInput,
  ): Promise<Resident> {
    return this.prisma.resident.update({ where: { id }, data });
  }

  async remove(id: string): Promise<Resident> {
    return this.prisma.resident.delete({ where: { id } });
  }
}
