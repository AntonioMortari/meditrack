import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/database/prisma.service';
import { AuditActor, AuditService } from '../audit/audit.service';
import {
  addDays,
  dayRange,
  isValidDateString,
  zonedDateString,
  zonedTimeToUtc,
} from '../../shared/time';
import {
  confirmationStatus,
  DOSE_EARLY_LIMIT_MIN,
  isAutoClosed,
  isOverdue,
  isTooEarly,
} from './dose-rules';
import {
  ConfirmDoseDto,
  ListDosesQueryDto,
  SkipDoseDto,
} from './dto/list-doses-query.dto';
import { ResidentStatusService } from './resident-status.service';

const MAX_RANGE_DAYS = 31;
const MAX_ROWS = 1000;

const doseInclude = {
  resident: {
    select: {
      id: true,
      name: true,
      initials: true,
      room: true,
      allergies: true,
    },
  },
  prescription: {
    select: { id: true, drug: true, dose: true, drugIcon: true, notes: true },
  },
  administeredBy: {
    select: { id: true, email: true, profile: { select: { name: true } } },
  },
} satisfies Prisma.DoseEventInclude;

type DoseRow = Prisma.DoseEventGetPayload<{ include: typeof doseInclude }>;

@Injectable()
export class DosesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly residentStatus: ResidentStatusService,
    private readonly audit: AuditService,
  ) {}

  private present(d: DoseRow, now: Date) {
    return {
      id: d.id,
      revision: d.revision,
      scheduledFor: d.scheduledFor,
      status: d.status,
      overdue: isOverdue(d.status, d.scheduledFor, now),
      autoClosed: isAutoClosed(d),
      administeredAt: d.administeredAt,
      administeredBy: d.administeredBy
        ? {
            id: d.administeredBy.id,
            name: d.administeredBy.profile?.name ?? d.administeredBy.email,
          }
        : null,
      note: d.note,
      skipReason: d.skipReason,
      resident: d.resident,
      prescription: d.prescription,
    };
  }

  private resolveRange(query: ListDosesQueryDto, now: Date) {
    const { from, to, date } = query;
    if (from || to) {
      if (!from || !to)
        throw new BadRequestException('Informe "from" e "to" juntos.');
      if (!isValidDateString(from) || !isValidDateString(to) || from > to) {
        throw new BadRequestException('Período inválido.');
      }
      if (addDays(from, MAX_RANGE_DAYS) <= to) {
        throw new BadRequestException(
          `O período pode ter no máximo ${MAX_RANGE_DAYS} dias.`,
        );
      }
      return { from, to };
    }
    const day = date ?? zonedDateString(now);
    if (!isValidDateString(day))
      throw new BadRequestException('Data inválida.');
    return { from: day, to: day };
  }

  async list(query: ListDosesQueryDto, now = new Date()) {
    const range = this.resolveRange(query, now);
    const start = zonedTimeToUtc(range.from);
    const end = dayRange(range.to).end;

    const rows = await this.prisma.doseEvent.findMany({
      where: {
        scheduledFor: { gte: start, lt: end },
        ...(query.residentId ? { residentId: query.residentId } : {}),
      },
      include: doseInclude,
      orderBy: [{ scheduledFor: 'asc' }, { resident: { name: 'asc' } }],
      take: MAX_ROWS,
    });

    const all = rows.map((r) => this.present(r, now));
    const summary = {
      total: all.length,
      pending: all.filter((d) => d.status === 'pending' && !d.overdue).length,
      overdue: all.filter((d) => d.overdue).length,
      confirmed: all.filter((d) => d.status === 'confirmed').length,
      late: all.filter((d) => d.status === 'late').length,
      skipped: all.filter((d) => d.status === 'skipped').length,
    };

    const filter = query.status;
    const items = filter
      ? all.filter((d) =>
          filter === 'overdue' ? d.overdue : d.status === filter,
        )
      : all;

    return { ...range, items, summary, truncated: rows.length === MAX_ROWS };
  }

  private async getOrFail(
    id: string,
    tx: Prisma.TransactionClient = this.prisma,
  ) {
    const dose = await tx.doseEvent.findUnique({ where: { id } });
    if (!dose) throw new NotFoundException('Dose não encontrada.');
    return dose;
  }

  private async finish(
    id: string,
    residentId: string,
    now: Date,
    tx: Prisma.TransactionClient = this.prisma,
  ) {
    await this.residentStatus.refresh(residentId, now, tx);
    const dose = await tx.doseEvent.findUniqueOrThrow({
      where: { id },
    });
    // Read relations sequentially: the pg adapter warns on concurrent queries
    // against a single transaction connection when Prisma expands an include.
    const resident = await tx.resident.findUniqueOrThrow({
      where: { id: dose.residentId },
      select: doseInclude.resident.select,
    });
    const prescription = await tx.prescription.findUniqueOrThrow({
      where: { id: dose.prescriptionId },
      select: doseInclude.prescription.select,
    });
    const administeredBy = await this.findAdministeredBy(
      dose.administeredById,
      tx,
    );
    return this.present(
      { ...dose, resident, prescription, administeredBy },
      now,
    );
  }

  private async findAdministeredBy(
    id: string | null,
    tx: Prisma.TransactionClient,
  ) {
    if (!id) return null;
    const user = await tx.user.findUnique({
      where: { id },
      select: { id: true, email: true },
    });
    if (!user) return null;
    const profile = await tx.profile.findUnique({
      where: { userId: id },
      select: { name: true },
    });
    return { ...user, profile };
  }

  async confirm(
    id: string,
    userId: string,
    dto: ConfirmDoseDto,
    now = new Date(),
  ) {
    return this.prisma.$transaction(async (tx) => {
      const dose = await this.getOrFail(id, tx);
      if (dto.revision != null && dto.revision !== dose.revision)
        throw new ConflictException(
          'Esta dose foi alterada. Atualize a agenda e tente novamente.',
        );
      if (dose.status !== 'pending')
        throw new ConflictException('Esta dose já foi registrada.');
      if (isTooEarly(dose.scheduledFor, now)) {
        throw new BadRequestException(
          `Esta dose só pode ser confirmada a partir de ${DOSE_EARLY_LIMIT_MIN} minutos antes do horário.`,
        );
      }

      // Conditional update: two caregivers tapping at once cannot both register the same dose.
      const { count } = await tx.doseEvent.updateMany({
        where: { id, status: 'pending', revision: dose.revision },
        data: {
          status: confirmationStatus(dose.scheduledFor, now),
          administeredAt: now,
          administeredById: userId,
          note: dto.note?.trim() || null,
          skipReason: null,
        },
      });
      if (count !== 1)
        throw new ConflictException('Esta dose já foi registrada.');
      return this.finish(id, dose.residentId, now, tx);
    });
  }

  async skip(id: string, userId: string, dto: SkipDoseDto, now = new Date()) {
    return this.prisma.$transaction(async (tx) => {
      const dose = await this.getOrFail(id, tx);
      if (dto.revision != null && dto.revision !== dose.revision)
        throw new ConflictException(
          'Esta dose foi alterada. Atualize a agenda e tente novamente.',
        );
      if (dose.status !== 'pending')
        throw new ConflictException('Esta dose já foi registrada.');

      const { count } = await tx.doseEvent.updateMany({
        where: { id, status: 'pending', revision: dose.revision },
        data: {
          status: 'skipped',
          administeredAt: null,
          administeredById: userId,
          skipReason: dto.reason.trim(),
          note: dto.note?.trim() || null,
        },
      });
      if (count !== 1)
        throw new ConflictException('Esta dose já foi registrada.');
      return this.finish(id, dose.residentId, now, tx);
    });
  }

  /** Undo a registration (mistakes happen). Clears who/when/why, so it is restricted to admins. */
  async reopen(
    id: string,
    actor?: AuditActor & { profile?: { name?: string } | null },
    ip?: string,
    now = new Date(),
    expectedRevision?: number,
  ) {
    const { result, previous } = await this.prisma.$transaction(async (tx) => {
      const dose = await tx.doseEvent.findUnique({ where: { id } });
      if (!dose) throw new NotFoundException('Dose não encontrada.');
      if (expectedRevision != null && expectedRevision !== dose.revision)
        throw new ConflictException(
          'Esta dose foi alterada. Atualize a agenda e tente novamente.',
        );
      if (dose.status === 'pending')
        return {
          result: await this.finish(id, dose.residentId, now, tx),
          previous: null,
        };
      // Reopen only the revision we read, even if the values later cycle back.
      const { count } = await tx.doseEvent.updateMany({
        where: {
          id,
          status: dose.status,
          revision: dose.revision,
        },
        data: {
          status: 'pending',
          administeredAt: null,
          administeredById: null,
          skipReason: null,
          note: null,
          reopenedAt: now,
        },
      });
      if (count !== 1) {
        throw new ConflictException(
          'Esta dose foi alterada. Atualize a agenda e tente novamente.',
        );
      }

      const administeredBy = await this.findAdministeredBy(
        dose.administeredById,
        tx,
      );
      const result = await this.finish(id, dose.residentId, now, tx);
      return {
        result,
        previous: {
          ...dose,
          administeredBy,
          resident: result.resident,
          prescription: result.prescription,
        },
      };
    });
    if (!previous) return result;

    // Reopening erases who registered the dose, so the trail keeps what was there before.
    await this.audit.record({
      actor: actor && {
        id: actor.id,
        email: actor.email,
        name: actor.profile?.name ?? null,
        role: actor.role,
      },
      action: 'dose.reopen',
      entity: 'Dose',
      entityId: id,
      entityLabel: `${previous.resident.name} · ${previous.prescription.drug}`,
      residentId: previous.residentId,
      ip,
      details: {
        previousStatus: previous.status,
        scheduledFor: previous.scheduledFor.toISOString(),
        previousAdministeredBy: previous.administeredBy
          ? (previous.administeredBy.profile?.name ??
            previous.administeredBy.email)
          : null,
        previousAdministeredAt: previous.administeredAt?.toISOString() ?? null,
        previousSkipReason: previous.skipReason,
        hadNote: Boolean(previous.note),
      },
    });
    return result;
  }
}
