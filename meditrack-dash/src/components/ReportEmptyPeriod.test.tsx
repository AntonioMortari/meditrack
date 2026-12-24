import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RelatoriosPage } from "@/routes/relatorios";

const state = vi.hoisted(() => ({ finalized: 0 }));
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => () => ({}) }));
vi.mock("@/components/AdminShell", () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/FormSelect", () => ({ FormSelect: () => <span /> }));
vi.mock("@/lib/queries", () => ({
  useResidentOptions: () => ({ data: [] }),
  useDrugs: () => ({ data: [] }),
  useReports: () => ({
    isPending: false,
    isError: false,
    data: {
      kpis: {
        programmed: state.finalized,
        adherenceRate: 0,
        adherenceDelta: 0,
        confirmed: 0,
        skipped: state.finalized,
        late: 0,
      },
      dailyAdhesion: [{ day: "Qui", date: "2026-12-24", value: 0 }],
      residents: [],
    },
  }),
}));

describe("relatório sem doses finalizadas", () => {
  it("não apresenta ausência de dados como 0% de adesão", () => {
    state.finalized = 0;
    render(<RelatoriosPage />);
    expect(screen.getByText("Sem doses finalizadas no período")).toBeInTheDocument();
    expect(screen.getByText("Sem dados no período.")).toBeInTheDocument();
    expect(screen.queryByText("0%")).not.toBeInTheDocument();
  });

  it("ainda mostra 0% quando há doses finalizadas e nenhuma no prazo", () => {
    state.finalized = 1;
    render(<RelatoriosPage />);
    expect(screen.getAllByText("0%").length).toBeGreaterThan(0);
    expect(screen.queryByText("Sem doses finalizadas no período")).not.toBeInTheDocument();
  });
});
