import { describe, expect, it } from "vitest";
import { adherenceOf, doseStatusMeta, groupByTime } from "./doses";
import type { Dose } from "./types";

const dose = (over: Partial<Dose> = {}): Dose => ({
  id: "d",
  scheduledFor: "2026-11-29T11:00:00Z",
  status: "pending",
  overdue: false,
  autoClosed: false,
  administeredAt: null,
  administeredBy: null,
  note: null,
  skipReason: null,
  resident: { id: "r", name: "Ana", initials: "A", room: "1", allergies: null },
  prescription: { id: "p", drug: "X", dose: "1mg", drugIcon: "pill", notes: null },
  ...over,
});

describe("doseStatusMeta", () => {
  it("shows a pending dose past the tolerance as overdue (danger)", () => {
    expect(doseStatusMeta(dose({ overdue: true }))).toMatchObject({
      label: "Atrasada",
      tone: "danger",
    });
    expect(doseStatusMeta(dose())).toMatchObject({ label: "Pendente", tone: "info" });
  });

  it("labels registered doses", () => {
    expect(doseStatusMeta(dose({ status: "confirmed" })).tone).toBe("success");
    expect(doseStatusMeta(dose({ status: "late" })).label).toBe("Dada com atraso");
    expect(doseStatusMeta(dose({ status: "skipped" })).label).toBe("Não administrada");
  });

  it("distinguishes a dose the system closed (nobody registered it) from a caregiver's skip", () => {
    expect(doseStatusMeta(dose({ status: "skipped", autoClosed: true }))).toMatchObject({
      label: "Sem registro",
      tone: "warning",
    });
  });
});

describe("groupByTime", () => {
  it("groups by clock time in chronological order", () => {
    const groups = groupByTime([
      dose({ id: "c", scheduledFor: "2026-11-29T23:00:00Z" }),
      dose({ id: "a", scheduledFor: "2026-11-29T11:00:00Z" }),
      dose({ id: "b", scheduledFor: "2026-11-29T11:00:00Z" }),
    ]);
    expect(groups.map((g) => g.time)).toEqual(["08:00", "20:00"]);
    expect(groups[0].doses.map((d) => d.id)).toEqual(["a", "b"]);
  });
});

describe("adherenceOf", () => {
  it("is confirmed ÷ resolved, ignoring pending doses", () => {
    expect(
      adherenceOf([
        { status: "confirmed" },
        { status: "late" },
        { status: "skipped" },
        { status: "pending" },
      ]),
    ).toBe(33);
    expect(adherenceOf([{ status: "pending" }])).toBe(0);
  });
});
