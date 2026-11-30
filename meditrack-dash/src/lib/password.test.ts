import { describe, expect, it } from "vitest";
import { generatePassword, validatePassword } from "./password";

describe("generatePassword", () => {
  it("has the requested length and only unambiguous characters", () => {
    const p = generatePassword(16);
    expect(p).toHaveLength(16);
    expect(p).toMatch(/^[A-HJ-NP-Za-km-z2-9]+$/); // no 0, O, 1, l, I
  });

  it("is different every time", () => {
    const set = new Set(Array.from({ length: 50 }, () => generatePassword()));
    expect(set.size).toBe(50);
  });
});

describe("validatePassword", () => {
  it("requires 8 to 72 characters", () => {
    expect(validatePassword("1234567")).toMatch(/pelo menos 8/);
    expect(validatePassword("12345678")).toBeNull();
    expect(validatePassword("x".repeat(73))).toMatch(/no máximo 72/);
  });
});
