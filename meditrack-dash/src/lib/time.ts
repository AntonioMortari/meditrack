/** Calendar helpers in the institution's time zone, matching the API (America/Sao_Paulo). */
export const APP_TIMEZONE = "America/Sao_Paulo";

const dateFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** 'YYYY-MM-DD' of `date` in the institution's time zone. */
export function dateString(date: Date = new Date()): string {
  return dateFmt.format(date);
}

export const todayString = () => dateString(new Date());

/** Store a date-only form value at midday UTC so it remains on that day in the institution's zone. */
export function calendarDateToIso(date: string): string {
  return new Date(`${date}T12:00:00.000Z`).toISOString();
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** 'HH:mm' of an ISO instant in the institution's time zone. */
export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", {
    timeZone: APP_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: APP_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDateTimeFull(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: APP_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

/** "domingo, 29 de novembro" for a 'YYYY-MM-DD' calendar date (no time zone shifting). */
export function formatDateLong(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("pt-BR", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

/** "29/11" for a 'YYYY-MM-DD' calendar date. */
export function formatDayShort(dateStr: string): string {
  const [, m, d] = dateStr.split("-");
  return `${d}/${m}`;
}
