import type { Dose } from "./types";
import { formatTime } from "./time";

export type DoseTone = "success" | "warning" | "danger" | "info" | "muted";

export type DoseStatusMeta = { label: string; tone: DoseTone; icon: string };

/** Display status of a dose: a pending dose past the tolerance is shown as overdue. */
export function doseStatusMeta(
  dose: Pick<Dose, "status" | "overdue"> & { autoClosed?: boolean },
): DoseStatusMeta {
  switch (dose.status) {
    case "pending":
      return dose.overdue
        ? { label: "Atrasada", tone: "danger", icon: "error" }
        : { label: "Pendente", tone: "info", icon: "schedule" };
    case "confirmed":
      return { label: "Confirmada", tone: "success", icon: "check_circle" };
    case "late":
      return { label: "Dada com atraso", tone: "warning", icon: "schedule_send" };
    case "skipped":
      if (dose.autoClosed)
        return { label: "Sem registro", tone: "warning", icon: "history_toggle_off" };
      return { label: "Não administrada", tone: "muted", icon: "do_not_disturb_on" };
  }
}

export const TONE_CLASSES: Record<DoseTone, string> = {
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning-foreground",
  danger: "bg-destructive-soft text-destructive",
  info: "bg-info-soft text-info",
  muted: "bg-muted text-muted-foreground",
};

/** Groups doses by their scheduled time ("08:00"), in chronological order. */
export function groupByTime(doses: Dose[]): { time: string; doses: Dose[] }[] {
  const groups = new Map<string, Dose[]>();
  for (const d of [...doses].sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor))) {
    const key = formatTime(d.scheduledFor);
    groups.set(key, [...(groups.get(key) ?? []), d]);
  }
  return [...groups].map(([time, list]) => ({ time, doses: list }));
}

export const SKIP_REASONS = [
  "Residente recusou",
  "Residente dormindo",
  "Náusea ou vômito",
  "Em jejum / exame",
  "Medicamento em falta",
  "Orientação médica",
] as const;

/** Adherence of a set of doses: confirmed ÷ resolved (pending excluded), as a rounded percent. */
export function adherenceOf(doses: Pick<Dose, "status">[]): number {
  const resolved = doses.filter((d) => d.status !== "pending");
  if (!resolved.length) return 0;
  return Math.round(
    (resolved.filter((d) => d.status === "confirmed").length / resolved.length) * 100,
  );
}
