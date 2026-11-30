import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/database/prisma.service';
import { paginated, resolvePage } from '../../shared/pagination/pagination';
import { dayRange, isValidDateString, zonedTimeToUtc } from '../../shared/time';
import { toCsv } from './audit-csv';
import { ListAuditQueryDto } from './dto/list-audit-query.dto';

export const AUDIT_EXPORT_MAX_ROWS = 10_000;

export interface AuditActor {
  id?: string | null;
  email?: string | null;
  name?: string | null;
  role?: string | null;
}

export interface AuditEntry {
  actor?: AuditActor;
  action: string;
  entity: string;
  entityId?: string | null;
  entityLabel?: string | null;
  residentId?: string | null;
  success?: boolean;
  ip?: string | null;
  details?: Prisma.InputJsonValue;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Never throws: a failure to write the trail must not undo the action the user just took. */
  async record(entry: AuditEntry): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          actorId: entry.actor?.id ?? null,
          actorEmail: entry.actor?.email ?? null,
          actorName: entry.actor?.name ?? null,
          actorRole: entry.actor?.role ?? null,
          action: entry.action,
          entity: entry.entity,
          entityId: entry.entityId ?? null,
          entityLabel: entry.entityLabel?.slice(0, 200) ?? null,
          residentId: entry.residentId ?? null,
          success: entry.success ?? true,
          ip: entry.ip ?? null,
          details: entry.details,
        },
      });
    } catch (error) {
      this.logger.error(
        `Falha ao gravar auditoria (${entry.action}): ${String(error)}`,
      );
    }
  }

  private buildWhere(query: ListAuditQueryDto): Prisma.AuditLogWhereInput {
    const where: Prisma.AuditLogWhereInput = {};

    if (query.entity) where.entity = query.entity;
    if (query.action) where.action = query.action;
    if (query.actorId) where.actorId = query.actorId;
    if (query.residentId) where.residentId = query.residentId;
    if (query.success !== undefined) where.success = query.success === 'true';

    const range: Prisma.DateTimeFilter = {};
    if (query.from && isValidDateString(query.from))
      range.gte = zonedTimeToUtc(query.from);
    if (query.to && isValidDateString(query.to))
      range.lt = dayRange(query.to).end;
    if (range.gte || range.lt) where.createdAt = range;

    const q = query.q?.trim();
    if (q) {
      where.OR = [
        { actorName: { contains: q, mode: 'insensitive' } },
        { actorEmail: { contains: q, mode: 'insensitive' } },
        { entityLabel: { contains: q, mode: 'insensitive' } },
      ];
    }
    return where;
  }

  async list(query: ListAuditQueryDto) {
    const { page, pageSize, skip, take } = resolvePage(query);
    const where = this.buildWhere(query);

    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return paginated(items, total, page, pageSize);
  }

  /** CSV of the filtered trail (newest first), capped so one click cannot dump the whole table. */
  async exportCsv(query: ListAuditQueryDto) {
    const rows = await this.prisma.auditLog.findMany({
      where: this.buildWhere(query),
      orderBy: { createdAt: 'desc' },
      take: AUDIT_EXPORT_MAX_ROWS + 1,
    });
    const truncated = rows.length > AUDIT_EXPORT_MAX_ROWS;
    return { csv: toCsv(truncated ? rows.slice(0, -1) : rows), truncated };
  }
}
