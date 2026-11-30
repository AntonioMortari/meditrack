import {
  addDays,
  weekdayOf,
  zonedDateString,
  zonedTimeToUtc,
  TIME_RE,
} from '../../shared/time';

/** A dose is "overdue" once it is pending this many minutes past its scheduled time. */
export const DOSE_TOLERANCE_MIN = 30;
/** Confirming a dose earlier than this many minutes before its time is refused (wrong-patient/time safety). */
export const DOSE_EARLY_LIMIT_MIN = 60;

/** Pending doses older than this are closed automatically as "not registered". */
export const AUTO_CLOSE_AFTER_HOURS = Math.max(
  1,
  Number(process.env.AUTO_CLOSE_AFTER_HOURS) || 12,
);
export const AUTO_CLOSE_REASON = 'Sem registro (fechada automaticamente)';

export const DOSE_STATUSES = [
  'pending',
  'confirmed',
  'late',
  'skipped',
] as const;
export type DoseStatus = (typeof DOSE_STATUSES)[number];

export interface PrescriptionSchedule {
  status: string;
  frequency: string;
  times: string[];
  startDate: Date;
  endDate: Date | null;
}

/**
 * Scheduled instants (UTC) of a prescription on a calendar day.
 * - only "Ativa" prescriptions generate doses, inside [startDate, endDate] (calendar days)
 * - "Se necessário" (as needed) never generates scheduled doses
 * - weekly prescriptions fall on the weekday of their start date
 */
export function expandPrescription(
  p: PrescriptionSchedule,
  dateStr: string,
): Date[] {
  if (p.status !== 'Ativa') return [];
  if (/necess/i.test(p.frequency)) return [];

  const startDay = zonedDateString(p.startDate);
  if (dateStr < startDay) return [];
  if (p.endDate && dateStr > zonedDateString(p.endDate)) return [];
  if (/semana/i.test(p.frequency) && weekdayOf(dateStr) !== weekdayOf(startDay))
    return [];

  const unique = [...new Set(p.times.filter((t) => TIME_RE.test(t)))].sort();
  return unique.map((t) => zonedTimeToUtc(dateStr, t));
}

/** A dose nobody registered and the system closed, as opposed to one a caregiver chose to skip. */
export function isAutoClosed(d: {
  status: string;
  skipReason: string | null;
  administeredById: string | null;
}): boolean {
  return (
    d.status === 'skipped' &&
    d.skipReason === AUTO_CLOSE_REASON &&
    !d.administeredById
  );
}

export function isOverdue(
  status: string,
  scheduledFor: Date,
  now = new Date(),
): boolean {
  return (
    status === 'pending' &&
    now.getTime() - scheduledFor.getTime() > DOSE_TOLERANCE_MIN * 60_000
  );
}

/** Status a dose gets when confirmed at `now`: on time → confirmed, otherwise → late. */
export function confirmationStatus(
  scheduledFor: Date,
  now = new Date(),
): 'confirmed' | 'late' {
  return now.getTime() - scheduledFor.getTime() > DOSE_TOLERANCE_MIN * 60_000
    ? 'late'
    : 'confirmed';
}

export function isTooEarly(scheduledFor: Date, now = new Date()): boolean {
  return scheduledFor.getTime() - now.getTime() > DOSE_EARLY_LIMIT_MIN * 60_000;
}

export { addDays };
