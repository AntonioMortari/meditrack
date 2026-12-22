import { describe, expect, it } from "vitest";
import { validatePrescriptionSchedule } from "./prescription-validation";

describe("prescription schedule validation", () => {
  it("requires a time for scheduled medication and permits as-needed without one", () => {
    expect(validatePrescriptionSchedule("1x ao dia", [], "2026-12-22", "")).toMatch(/horário/);
    expect(validatePrescriptionSchedule("Se necessário", [], "2026-12-22", "")).toBeNull();
    expect(validatePrescriptionSchedule("1x ao dia", ["08:00"], "2026-12-22", "")).toBeNull();
  });
  it("rejects a missing start or an end before the start", () => {
    expect(validatePrescriptionSchedule("1x ao dia", ["08:00"], "", "")).toMatch(/início/);
    expect(
      validatePrescriptionSchedule("1x ao dia", ["08:00"], "2026-12-22", "2026-12-21"),
    ).toMatch(/fim/);
  });
  it("requires the number of times to match the selected frequency", () => {
    expect(validatePrescriptionSchedule("1x ao dia", ["08:00", "20:00"], "2026-12-22", "")).toMatch(
      /1 horário/,
    );
    expect(validatePrescriptionSchedule("2x ao dia", ["08:00"], "2026-12-22", "")).toMatch(
      /2 horários/,
    );
    expect(
      validatePrescriptionSchedule("2x ao dia", ["08:00", "20:00"], "2026-12-22", ""),
    ).toBeNull();
  });
});
