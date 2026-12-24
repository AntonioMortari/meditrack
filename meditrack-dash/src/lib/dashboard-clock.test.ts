import { describe, expect, it } from "vitest";
import { dashboardClock } from "./dashboard-clock";

describe("relógio do painel", () => {
  it("usa o dia da instituição na virada de data UTC", () => {
    const before = dashboardClock(new Date("2026-12-24T02:30:00Z"));
    expect(before.greeting).toBe("Boa noite");
    expect(before.date).toContain("23 de dezembro de 2026");
    const after = dashboardClock(new Date("2026-12-24T03:00:00Z"));
    expect(after.greeting).toBe("Bom dia");
    expect(after.date).toContain("24 de dezembro de 2026");
  });

  it("muda a saudação ao meio-dia e às 18h da instituição", () => {
    expect(dashboardClock(new Date("2026-12-24T14:59:00Z")).greeting).toBe("Bom dia");
    expect(dashboardClock(new Date("2026-12-24T15:00:00Z")).greeting).toBe("Boa tarde");
    expect(dashboardClock(new Date("2026-12-24T21:00:00Z")).greeting).toBe("Boa noite");
  });
});
