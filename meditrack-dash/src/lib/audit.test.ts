import { describe, expect, it, vi } from "vitest";
import { auditActor, auditDetail, auditMeta } from "./audit";
import type { AuditEntry } from "./types";

const entry = (over: Partial<AuditEntry> = {}): AuditEntry => ({
  id: "1",
  createdAt: "2026-11-29T12:00:00Z",
  actorId: "u1",
  actorEmail: "a@x.com",
  actorName: "Ana",
  actorRole: "ADMIN",
  action: "resident.update",
  entity: "Resident",
  entityId: "r1",
  entityLabel: "Maria",
  residentId: "r1",
  success: true,
  ip: null,
  details: null,
  ...over,
});

describe("auditMeta", () => {
  it("labels known actions and falls back to the raw key", () => {
    expect(auditMeta("dose.reopen")).toMatchObject({
      label: "Registro de dose desfeito",
      tone: "danger",
    });
    expect(auditMeta("algo.novo").label).toBe("algo.novo");
  });
});

describe("auditActor", () => {
  it("prefers the name, then the e-mail, then 'Sistema'", () => {
    expect(auditActor(entry())).toBe("Ana");
    expect(auditActor(entry({ actorName: null }))).toBe("a@x.com");
    expect(auditActor(entry({ actorName: null, actorEmail: null }))).toBe("Sistema");
  });
});

describe("auditDetail", () => {
  it("lists changed fields by their Portuguese names", () => {
    expect(auditDetail(entry({ details: { fields: ["allergies", "room"] } }))).toBe(
      "Campos: alergias, quarto",
    );
  });

  it("explains who had registered a dose that was undone", () => {
    expect(
      auditDetail(
        entry({
          action: "dose.reopen",
          details: { previousStatus: "confirmed", previousAdministeredBy: "Carla" },
        }),
      ),
    ).toBe("Estava confirmada por Carla");
  });

  it("explains an undone automatic closing", () => {
    expect(
      auditDetail(
        entry({
          action: "dose.reopen",
          details: {
            previousStatus: "skipped",
            previousAdministeredBy: null,
            previousSkipReason: "Sem registro (fechada automaticamente)",
          },
        }),
      ),
    ).toBe("Estava sem registro (fechada pelo sistema)");
  });

  it("shows the reason of a skipped dose and the lateness of a confirmed one", () => {
    expect(auditDetail(entry({ action: "dose.skip", details: { skipReason: "Recusou" } }))).toBe(
      "Motivo: Recusou",
    );
    expect(auditDetail(entry({ action: "dose.confirm", details: { status: "late" } }))).toBe(
      "Dada com atraso",
    );
  });

  it("describes failed and blocked sign-ins", () => {
    const base = { action: "auth.login", success: false };
    expect(auditDetail(entry({ ...base, details: { httpStatus: 401 } }))).toMatch(/recusada/);
    expect(auditDetail(entry({ ...base, details: { httpStatus: 429 } }))).toMatch(/Bloqueado/);
  });

  it("returns null when there is nothing to add", () => {
    expect(auditDetail(entry())).toBeNull();
  });
});

describe("downloadText", () => {
  it("clicks a temporary link carrying the file name and revokes the URL", async () => {
    const { downloadText } = await import("./audit");
    const create = vi.fn(() => "blob:x");
    const revoke = vi.fn();
    vi.stubGlobal("URL", { createObjectURL: create, revokeObjectURL: revoke });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    downloadText("a.csv", "x;y");
    expect(create).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
    expect(revoke).toHaveBeenCalledWith("blob:x");
    vi.unstubAllGlobals();
    click.mockRestore();
  });
});
