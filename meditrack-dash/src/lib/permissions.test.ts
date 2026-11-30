import { describe, expect, it } from "vitest";
import { can } from "./permissions";

describe("can", () => {
  it("only SUPER_ADMIN manages admins", () => {
    expect(can("SUPER_ADMIN", "admin:manage")).toBe(true);
    expect(can("ADMIN", "admin:manage")).toBe(false);
    expect(can("USER", "admin:manage")).toBe(false);
  });

  it("USER cannot write residents or professionals, ADMIN can", () => {
    for (const action of ["resident:write", "professional:write"] as const) {
      expect(can("USER", action)).toBe(false);
      expect(can("ADMIN", action)).toBe(true);
    }
  });

  it("only admins read the audit trail", () => {
    expect(can("USER", "audit:read")).toBe(false);
    expect(can("ADMIN", "audit:read")).toBe(true);
    expect(can("SUPER_ADMIN", "audit:read")).toBe(true);
  });

  it("denies everything while the role is unknown", () => {
    expect(can(undefined, "resident:write")).toBe(false);
    expect(can(undefined, "prescription:write")).toBe(false);
  });
});
