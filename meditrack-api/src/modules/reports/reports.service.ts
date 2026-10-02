import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infra/database/prisma.service';
import { CacheService } from '../../infra/cache/cache.service';
import { CacheKeys, CacheTtl } from '../../infra/cache/cache-keys';

const DAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function rate(confirmed: number, programmed: number): number {
  if (programmed <= 0) return 0;
  return Math.round((confirmed / programmed) * 100);
}

type SummaryFilters = {
  period?: string;
  residentId?: string;
  drug?: string;
};

@Injectable()
export class ReportsService {
  constructor(
    private prisma: PrismaService,
    private cache: CacheService,
  ) {}

  private periodToDays(period?: string): number {
    if (period === '30') return 30;
    if (period === 'month') return new Date().getDate();
    return 7;
  }

  /**
   * Cached per (period, resident, drug). `residentId`/`drug` come from the query
   * string, so oversized values bypass the cache to keep key cardinality bounded.
   */
  async summary(filters: SummaryFilters) {
    const period = ['30', 'month'].includes(filters.period ?? '') ? filters.period! : '7';
    const residentId = filters.residentId || 'all';
    const drug = filters.drug || 'all';

    if (residentId.length > 64 || drug.length > 100) {
      return this.computeSummary(filters);
    }
    const key = CacheKeys.reportsSummary(
      period,
      encodeURIComponent(residentId),
      encodeURIComponent(drug),
    );
    return (await this.cache.getOrSet(key, CacheTtl.reportsSummary, () =>
      this.computeSummary(filters),
    ))!;
  }

  async dashboard() {
    return (await this.cache.getOrSet(CacheKeys.reportsDashboard, CacheTtl.reportsDashboard, () =>
      this.computeDashboard(),
    ))!;
  }

  private async computeSummary(filters: SummaryFilters) {
    const days = this.periodToDays(filters.period);
    const now = new Date();
    const periodStart = startOfDay(new Date(now.getTime() - (days - 1) * 86400000));

    const where: any = {
      scheduledFor: { gte: periodStart },
    };
    if (filters.residentId && filters.residentId !== 'all') {
      where.residentId = filters.residentId;
    }
    if (filters.drug && filters.drug !== 'all') {
      where.prescription = { is: { drug: filters.drug } };
    }

    const events = await this.prisma.doseEvent.findMany({
      where,
      include: {
        resident: { select: { id: true, name: true, initials: true, room: true } },
      },
    });

    const due = events.filter((e) => e.status !== 'pending');
    const confirmed = due.filter((e) => e.status === 'confirmed').length;
    const skipped = due.filter((e) => e.status === 'skipped').length;
    const late = due.filter((e) => e.status === 'late').length;
    const programmed = due.length;

    // Previous period (same length) for delta
    const prevStart = startOfDay(new Date(periodStart.getTime() - days * 86400000));
    const prevWhere: any = {
      scheduledFor: { gte: prevStart, lt: periodStart },
      status: { not: 'pending' },
    };
    if (where.residentId) prevWhere.residentId = where.residentId;
    if (where.prescription) prevWhere.prescription = where.prescription;
    const prevEvents = await this.prisma.doseEvent.findMany({ where: prevWhere });
    const prevConfirmed = prevEvents.filter((e) => e.status === 'confirmed').length;
    const prevRate = rate(prevConfirmed, prevEvents.length);
    const currentRate = rate(confirmed, programmed);

    // Daily adhesion
    const dailyMap = new Map<string, { confirmed: number; total: number; date: Date }>();
    for (let i = 0; i < days; i++) {
      const d = startOfDay(new Date(periodStart.getTime() + i * 86400000));
      dailyMap.set(d.toISOString(), { confirmed: 0, total: 0, date: d });
    }
    for (const e of due) {
      const key = startOfDay(new Date(e.scheduledFor)).toISOString();
      const bucket = dailyMap.get(key);
      if (bucket) {
        bucket.total++;
        if (e.status === 'confirmed') bucket.confirmed++;
      }
    }
    const dailyAdhesion = Array.from(dailyMap.values()).map((b) => ({
      day: DAY_LABELS[b.date.getDay()],
      date: b.date.toISOString().split('T')[0],
      value: rate(b.confirmed, b.total),
    }));

    // Per resident breakdown
    const byResident = new Map<
      string,
      {
        id: string;
        name: string;
        initials: string;
        room: string;
        programmed: number;
        confirmed: number;
        skipped: number;
        delayed: number;
      }
    >();
    for (const e of due) {
      const r = e.resident;
      if (!byResident.has(r.id)) {
        byResident.set(r.id, {
          id: r.id,
          name: r.name,
          initials: r.initials,
          room: r.room,
          programmed: 0,
          confirmed: 0,
          skipped: 0,
          delayed: 0,
        });
      }
      const row = byResident.get(r.id)!;
      row.programmed++;
      if (e.status === 'confirmed') row.confirmed++;
      else if (e.status === 'skipped') row.skipped++;
      else if (e.status === 'late') row.delayed++;
    }
    const residents = Array.from(byResident.values())
      .map((r) => ({ ...r, rate: rate(r.confirmed, r.programmed) }))
      .sort((a, b) => a.rate - b.rate);

    // Average late minutes (rough): difference between administeredAt and scheduledFor for late events
    const lateEvents = due.filter((e) => e.status === 'late' && e.administeredAt);
    let avgLateMin = 0;
    if (lateEvents.length) {
      const totalMin = lateEvents.reduce(
        (acc, e) =>
          acc +
          Math.max(
            0,
            Math.round(
              (new Date(e.administeredAt!).getTime() -
                new Date(e.scheduledFor).getTime()) /
                60000,
            ),
          ),
        0,
      );
      avgLateMin = Math.round(totalMin / lateEvents.length);
    }

    return {
      kpis: {
        adherenceRate: currentRate,
        adherenceDelta: currentRate - prevRate,
        confirmed,
        skipped,
        late,
        programmed,
        avgLateMin,
      },
      dailyAdhesion,
      residents,
      periodDays: days,
    };
  }

  private async computeDashboard() {
    const now = new Date();
    const todayStart = startOfDay(now);
    const todayEnd = new Date(todayStart.getTime() + 86400000);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const todayEvents = await this.prisma.doseEvent.findMany({
      where: { scheduledFor: { gte: todayStart, lt: todayEnd } },
      include: {
        resident: { select: { id: true, name: true, initials: true, room: true } },
        prescription: { select: { drug: true } },
      },
      orderBy: { scheduledFor: 'desc' },
    });

    const confirmedToday = todayEvents.filter((e) => e.status === 'confirmed').length;
    const programmedToday = todayEvents.length;
    const pendingToday = todayEvents.filter((e) => e.status === 'pending').length;
    const lateToday = todayEvents.filter((e) => e.status === 'late').length;
    const lateResidentIds = new Set(
      todayEvents.filter((e) => e.status === 'late' || e.status === 'skipped').map((e) => e.residentId),
    );

    // Month adherence
    const monthEvents = await this.prisma.doseEvent.findMany({
      where: { scheduledFor: { gte: monthStart, lt: todayEnd }, status: { not: 'pending' } },
    });
    const monthConfirmed = monthEvents.filter((e) => e.status === 'confirmed').length;
    const monthAdherence = rate(monthConfirmed, monthEvents.length);

    const statusLabel: Record<string, { label: string; status: string }> = {
      confirmed: { label: 'Confirmada', status: 'done' },
      pending: { label: 'Pendente', status: 'pending' },
      late: { label: 'Atrasada', status: 'late' },
      skipped: { label: 'Pulada', status: 'late' },
    };

    const events = todayEvents.slice(0, 8).map((e) => {
      const s = statusLabel[e.status] ?? { label: e.status, status: 'pending' };
      const time = new Date(e.scheduledFor).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      });
      return {
        id: e.id,
        status: s.status,
        name: e.resident.name,
        initials: e.resident.initials,
        detail: `${e.prescription.drug} • Q. ${e.resident.room}`,
        time,
      };
    });

    const alerts = todayEvents
      .filter((e) => e.status === 'late' || e.status === 'skipped' || e.status === 'pending')
      .slice(0, 5)
      .map((e) => ({
        id: e.id,
        name: e.resident.name,
        message:
          e.status === 'late'
            ? `Dose de ${e.prescription.drug} administrada com atraso (Q. ${e.resident.room})`
            : e.status === 'skipped'
              ? `Dose de ${e.prescription.drug} não confirmada (Q. ${e.resident.room})`
              : `Dose de ${e.prescription.drug} pendente (Q. ${e.resident.room})`,
        urgent: e.status === 'late' || e.status === 'skipped',
      }));

    return {
      stats: {
        confirmedToday,
        programmedToday,
        pendingToday,
        lateResidents: lateResidentIds.size,
        monthAdherence,
      },
      events,
      alerts,
    };
  }
}
