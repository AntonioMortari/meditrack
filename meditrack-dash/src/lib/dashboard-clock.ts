import { APP_TIMEZONE } from "./time";

/** Greeting and date follow the same institutional day as the dose agenda. */
export function dashboardClock(now = new Date()) {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: APP_TIMEZONE,
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );
  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  const date = now.toLocaleDateString("pt-BR", {
    timeZone: APP_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return { greeting, date: date.charAt(0).toUpperCase() + date.slice(1) };
}
