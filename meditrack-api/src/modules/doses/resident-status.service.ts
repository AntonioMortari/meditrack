import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infra/database/prisma.service';
import { dayRange, zonedDateString } from '../../shared/time';
import { DOSE_TOLERANCE_MIN } from './dose-rules';

/**
 * Keeps `Resident.status` honest: a resident with a dose still pending past the tolerance (today)
 * is "Atrasado"; once nothing is overdue an "Atrasado" resident goes back to "Em dia".
 * "Pausado" is a manual decision and is never touched.
 */
@Injectable()
export class ResidentStatusService {
  constructor(private readonly prisma: PrismaService) {}

  async refresh(residentId?: string, now = new Date()): Promise<void> {
    const todayStart = dayRange(zonedDateString(now)).start;
    const cutoff = new Date(now.getTime() - DOSE_TOLERANCE_MIN * 60_000);

    const overdue = await this.prisma.doseEvent.groupBy({
      by: ['residentId'],
      where: {
        status: 'pending',
        scheduledFor: { gte: todayStart, lt: cutoff },
        ...(residentId ? { residentId } : {}),
      },
    });
    const overdueIds = overdue.map((o) => o.residentId);

    await this.prisma.resident.updateMany({
      where: {
        id: { in: overdueIds },
        status: { in: ['Em dia', 'Programado'] },
      },
      data: { status: 'Atrasado' },
    });
    await this.prisma.resident.updateMany({
      where: {
        status: 'Atrasado',
        ...(residentId ? { id: residentId } : {}),
        NOT: { id: { in: overdueIds } },
      },
      data: { status: 'Em dia' },
    });
  }
}
