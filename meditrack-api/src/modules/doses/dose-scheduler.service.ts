import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/database/prisma.service';
import { addDays, dayRange, zonedDateString } from '../../shared/time';
import {
  AUTO_CLOSE_AFTER_HOURS,
  AUTO_CLOSE_REASON,
  expandPrescription,
} from './dose-rules';
import { ResidentStatusService } from './resident-status.service';

const TICK_MS = 5 * 60_000;

/** Turns prescriptions into scheduled `DoseEvent`s (today and tomorrow) and keeps resident status current. */
@Injectable()
export class DoseSchedulerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DoseSchedulerService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly residentStatus: ResidentStatusService,
  ) {}

  onModuleInit() {
    if (process.env.DISABLE_DOSE_SCHEDULER === 'true') return;
    void this.tick();
    this.timer = setInterval(() => void this.tick(), TICK_MS);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async tick(now = new Date()): Promise<void> {
    try {
      const today = zonedDateString(now);
      await this.generateForDate(today);
      await this.generateForDate(addDays(today, 1));
      await this.closeStale(now);
      await this.residentStatus.refresh(undefined, now);
    } catch (err) {
      this.logger.warn(`dose scheduler tick failed: ${(err as Error).message}`);
    }
  }

  /**
   * Pending doses older than AUTO_CLOSE_AFTER_HOURS were never registered: close them as skipped with a
   * fixed reason and no responsible user (so they read as "no record", not as a caregiver's decision).
   * Doses an admin reopened are left alone so they can be registered retroactively.
   */
  async closeStale(now = new Date()): Promise<number> {
    const cutoff = new Date(now.getTime() - AUTO_CLOSE_AFTER_HOURS * 3_600_000);
    const { count } = await this.prisma.doseEvent.updateMany({
      where: {
        status: 'pending',
        scheduledFor: { lt: cutoff },
        reopenedAt: null,
      },
      data: {
        status: 'skipped',
        skipReason: AUTO_CLOSE_REASON,
        administeredAt: null,
        administeredById: null,
      },
    });
    if (count)
      this.logger.log(
        `Closed ${count} unregistered doses older than ${AUTO_CLOSE_AFTER_HOURS}h`,
      );
    return count;
  }

  /** Idempotent: existing (prescription, time) pairs are skipped by the unique index. */
  async generateForDate(
    dateStr: string,
    prescriptionId?: string,
    tx?: Prisma.TransactionClient,
  ): Promise<number> {
    if (!tx) {
      // Read each prescription under a row lock. A concurrent edit holds an exclusive
      // lock while replacing its doses, so generation cannot reinsert an old schedule.
      const ids = await this.prisma.prescription.findMany({
        where: {
          status: 'Ativa',
          ...(prescriptionId ? { id: prescriptionId } : {}),
        },
        select: { id: true },
      });
      let total = 0;
      for (const { id } of ids) {
        try {
          total += await this.prisma.$transaction(async (client) => {
            await client.$queryRaw`SELECT id FROM "Prescription" WHERE id = ${id} FOR SHARE`;
            return this.generateForDate(dateStr, id, client);
          });
        } catch (err) {
          // A targeted call must report failure; during a full tick, continue with
          // other prescriptions and retry the failed one on a later tick.
          if (prescriptionId) throw err;
          this.logger.warn(
            `dose generation failed for prescription ${id}: ${(err as Error).message}`,
          );
        }
      }
      return total;
    }

    const prescriptions = await tx.prescription.findMany({
      where: {
        status: 'Ativa',
        ...(prescriptionId ? { id: prescriptionId } : {}),
      },
      select: {
        id: true,
        residentId: true,
        status: true,
        frequency: true,
        times: true,
        startDate: true,
        endDate: true,
      },
    });

    const data = prescriptions.flatMap((p) =>
      expandPrescription(p, dateStr).map((scheduledFor) => ({
        prescriptionId: p.id,
        residentId: p.residentId,
        scheduledFor,
      })),
    );
    if (!data.length) return 0;
    const { count } = await tx.doseEvent.createMany({
      data,
      skipDuplicates: true,
    });
    return count;
  }

  /**
   * Call after a prescription is created, edited or removed: drops its not-yet-given doses from today
   * on and regenerates them from the current schedule. Doses already confirmed/skipped are kept.
   */
  async syncPrescription(
    prescriptionId: string,
    now = new Date(),
    tx?: Prisma.TransactionClient,
    affectedResidentIds?: string[],
  ): Promise<void> {
    if (!tx) {
      return this.prisma.$transaction(async (client) => {
        await client.$queryRaw`SELECT id FROM "Prescription" WHERE id = ${prescriptionId} FOR UPDATE`;
        await this.syncPrescription(
          prescriptionId,
          now,
          client,
          affectedResidentIds,
        );
      });
    }
    const today = zonedDateString(now);
    await tx.doseEvent.deleteMany({
      where: {
        prescriptionId,
        status: 'pending',
        scheduledFor: { gte: dayRange(today).start },
      },
    });
    await this.generateForDate(today, prescriptionId, tx);
    await this.generateForDate(addDays(today, 1), prescriptionId, tx);
    if (affectedResidentIds) {
      for (const id of [...new Set(affectedResidentIds)].sort()) {
        await this.residentStatus.refresh(id, now, tx);
      }
    } else {
      await this.residentStatus.refresh(undefined, now, tx);
    }
  }
}
