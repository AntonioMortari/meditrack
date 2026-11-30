import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infra/database/prisma.service';
import { Prisma, Professional } from '@prisma/client';
import { ProfessionalGroup } from '../dto/list-professionals-query.dto';

interface ListFilter {
  q?: string;
  group?: ProfessionalGroup;
}

const NURSING: Prisma.ProfessionalWhereInput = {
  role: { contains: 'enferm', mode: 'insensitive' },
};
const CAREGIVER: Prisma.ProfessionalWhereInput = {
  role: { contains: 'cuidador', mode: 'insensitive' },
};

function buildWhere({ q, group }: ListFilter): Prisma.ProfessionalWhereInput {
  const and: Prisma.ProfessionalWhereInput[] = [];
  const term = q?.trim();
  if (term) {
    and.push({
      OR: [
        { name: { contains: term, mode: 'insensitive' } },
        { role: { contains: term, mode: 'insensitive' } },
        { registry: { contains: term, mode: 'insensitive' } },
        { email: { contains: term, mode: 'insensitive' } },
      ],
    });
  }
  if (group === 'enfermagem') and.push(NURSING);
  if (group === 'cuidadores') and.push(CAREGIVER);
  if (group === 'outros') and.push({ NOT: { OR: [NURSING, CAREGIVER] } });
  return and.length ? { AND: and } : {};
}

@Injectable()
export class ProfessionalsRepository {
  constructor(private prisma: PrismaService) {}

  async create(data: Prisma.ProfessionalCreateInput): Promise<Professional> {
    return this.prisma.professional.create({ data });
  }

  async findPage(
    filter: ListFilter & { skip: number; take: number },
  ): Promise<Professional[]> {
    return this.prisma.professional.findMany({
      where: buildWhere(filter),
      orderBy: { name: 'asc' },
      skip: filter.skip,
      take: filter.take,
    });
  }

  async count(filter: ListFilter): Promise<number> {
    return this.prisma.professional.count({ where: buildWhere(filter) });
  }

  /** Whole-team numbers for the header cards, independent of the list filters. */
  async stats() {
    const [total, active, nursing, caregivers] = await Promise.all([
      this.prisma.professional.count(),
      this.prisma.professional.count({ where: { active: true } }),
      this.prisma.professional.count({ where: NURSING }),
      this.prisma.professional.count({ where: CAREGIVER }),
    ]);
    return {
      total,
      active,
      nursing,
      caregivers,
      others: total - nursing - caregivers,
    };
  }

  async findById(id: string): Promise<Professional | null> {
    return this.prisma.professional.findUnique({ where: { id } });
  }

  async update(
    id: string,
    data: Prisma.ProfessionalUpdateInput,
  ): Promise<Professional> {
    return this.prisma.professional.update({ where: { id }, data });
  }

  async remove(id: string): Promise<Professional> {
    return this.prisma.professional.delete({ where: { id } });
  }
}
