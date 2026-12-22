import { describe, expect, it } from "vitest";
import {
  addDays,
  calendarDateToIso,
  dateString,
  formatDateLong,
  formatDayShort,
  formatTime,
} from "./time";

describe("time helpers (America/Sao_Paulo)", () => {
  it("keeps form dates on the selected calendar day in São Paulo", () => {
    for (const day of ["2026-01-01", "2026-12-31", "2024-02-29"]) {
      expect(dateString(new Date(calendarDateToIso(day)))).toBe(day);
    }
  });
  it("uses the institution's calendar day, not the browser's or UTC", () => {
    // 01:00 UTC is still the previous evening in São Paulo.
    expect(dateString(new Date("2026-11-30T01:00:00Z"))).toBe("2026-11-29");
    expect(dateString(new Date("2026-11-30T03:00:00Z"))).toBe("2026-11-30");
  });

  it("formats clock times in the institution's zone", () => {
    expect(formatTime("2026-11-29T11:00:00Z")).toBe("08:00");
    expect(formatTime("2026-11-30T02:30:00Z")).toBe("23:30");
  });

  it("adds days across month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("formats calendar dates without shifting them", () => {
    expect(formatDateLong("2026-11-29")).toMatch(/domingo.*29.*novembro/);
    expect(formatDayShort("2026-11-29")).toBe("29/11");
  });
});
