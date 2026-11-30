import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { DoseRow } from "./DoseRow";
import type { Dose } from "@/lib/types";

// The router Link needs a router context; a plain anchor is enough here.
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}));

const base: Dose = {
  id: "d1",
  scheduledFor: "2026-11-29T11:00:00Z",
  status: "pending",
  overdue: false,
  autoClosed: false,
  administeredAt: null,
  administeredBy: null,
  note: null,
  skipReason: null,
  resident: { id: "r1", name: "Maria Silva", initials: "MS", room: "12", allergies: "Dipirona" },
  prescription: { id: "p1", drug: "Losartana", dose: "50mg", drugIcon: "pill", notes: null },
};

const handlers = () => ({ onConfirm: vi.fn(), onSkip: vi.fn(), onReopen: vi.fn() });

describe("DoseRow", () => {
  it("shows the resident's allergy next to the drug (safety)", () => {
    render(<DoseRow dose={base} {...handlers()} />);
    expect(screen.getByText(/Alergia: Dipirona/)).toBeInTheDocument();
  });

  it("pending doses can be confirmed or skipped", async () => {
    const h = handlers();
    render(<DoseRow dose={base} {...h} />);
    await userEvent.click(screen.getByRole("button", { name: /Confirmar/ }));
    expect(h.onConfirm).toHaveBeenCalledWith(base);
    await userEvent.click(screen.getByRole("button", { name: "Não administrar" }));
    expect(h.onSkip).toHaveBeenCalledWith(base);
  });

  it("flags overdue doses", () => {
    render(<DoseRow dose={{ ...base, overdue: true }} {...handlers()} />);
    expect(screen.getByText("Atrasada")).toBeInTheDocument();
  });

  it("registered doses show who gave them and hide the register buttons", () => {
    const given: Dose = {
      ...base,
      status: "confirmed",
      administeredAt: "2026-11-29T11:05:00Z",
      administeredBy: { id: "u1", name: "Pedro Alves" },
    };
    render(<DoseRow dose={given} {...handlers()} />);
    expect(screen.getByText(/por Pedro Alves/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Confirmar/ })).not.toBeInTheDocument();
  });

  it("shows the skip reason, and 'Desfazer' only for users allowed to reopen", async () => {
    const skipped: Dose = { ...base, status: "skipped", skipReason: "Residente recusou" };
    const h = handlers();
    const { rerender } = render(<DoseRow dose={skipped} {...h} />);
    expect(screen.getByText(/Motivo: Residente recusou/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Desfazer" })).not.toBeInTheDocument();

    rerender(<DoseRow dose={skipped} canReopen {...h} />);
    await userEvent.click(screen.getByRole("button", { name: "Desfazer" }));
    expect(h.onReopen).toHaveBeenCalledWith(skipped);
  });

  it("explains auto-closed doses instead of showing a skip reason, and points admins to 'Desfazer'", async () => {
    const closed: Dose = {
      ...base,
      status: "skipped",
      autoClosed: true,
      skipReason: "Sem registro (fechada automaticamente)",
    };
    const h = handlers();
    const { rerender } = render(<DoseRow dose={closed} {...h} />);
    expect(screen.getByText("Sem registro")).toBeInTheDocument();
    expect(screen.getByText(/fechada automaticamente/)).toBeInTheDocument();
    expect(screen.getByText(/Peça a um administrador/)).toBeInTheDocument();
    expect(screen.queryByText(/Motivo:/)).not.toBeInTheDocument();

    rerender(<DoseRow dose={closed} canReopen {...h} />);
    expect(screen.getByText(/Use “Desfazer”/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Desfazer" }));
    expect(h.onReopen).toHaveBeenCalledWith(closed);
  });
});
