import type { Role } from "./types";

/** Mirrors the @Roles() rules of meditrack-api. The API stays the source of truth; this only hides what would 403. */
export type Action =
  | "resident:write"
  | "institution:write"
  | "professional:write"
  | "prescription:write"
  | "admin:manage"
  | "dose:reopen"
  | "audit:read";

const MATRIX: Record<Action, Role[]> = {
  "institution:write": ["ADMIN", "SUPER_ADMIN"],
  "resident:write": ["ADMIN", "SUPER_ADMIN"],
  "professional:write": ["ADMIN", "SUPER_ADMIN"],
  // The API does not restrict prescriptions by role today, so every signed-in user can write them.
  "prescription:write": ["USER", "ADMIN", "SUPER_ADMIN"],
  "admin:manage": ["SUPER_ADMIN"],
  // Undoing a registration erases who gave the dose, so only admins may do it.
  "dose:reopen": ["ADMIN", "SUPER_ADMIN"],
  // Who did what, including who registered each dose: management only.
  "audit:read": ["ADMIN", "SUPER_ADMIN"],
};

export function can(role: Role | undefined, action: Action): boolean {
  return !!role && MATRIX[action].includes(role);
}
