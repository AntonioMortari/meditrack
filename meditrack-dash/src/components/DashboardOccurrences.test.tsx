import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Dashboard } from "@/routes/dashboard";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => () => ({}),
  useNavigate: () => vi.fn(),
  Link: ({
    children,
    search,
  }: {
    children: React.ReactNode;
    search?: { filter?: string; residentId?: string };
  }) => (
    <a
      href={`/plantao?filter=${search?.filter ?? "all"}${search?.residentId ? `&residentId=${search.residentId}` : ""}`}
    >
      {children}
    </a>
  ),
}));
vi.mock("@/components/AdminShell", () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/lib/queries", () => ({
  useMe: () => ({ user: null }),
  useDashboard: () => ({
    isPending: false,
    isError: false,
    data: {
      stats: {},
      events: [
        { id: "1", name: "Ana", status: "late", kind: "overdue", detail: "A", time: "08:00" },
        { id: "2", name: "Bia", status: "late", kind: "late", detail: "B", time: "09:00" },
        { id: "3", name: "Cida", status: "late", kind: "skipped", detail: "C", time: "10:00" },
        { id: "4", name: "Dora", status: "late", detail: "D", time: "11:00" },
      ],
      alerts: [
        { id: "1", name: "Ana", message: "Aguardando", filter: "overdue", residentId: "r1" },
        { id: "2", name: "Bia", message: "Registrada", filter: "done" },
        { id: "3", name: "Cida", message: "Não administrada", filter: "skipped" },
        { id: "4", name: "Dora", message: "Dados antigos" },
      ],
    },
  }),
}));

describe("ocorrências do painel", () => {
  it("distingue os estados e abre o filtro correto, inclusive com API anterior", () => {
    render(<Dashboard />);
    expect(screen.getByText("Atrasada")).toBeInTheDocument();
    expect(screen.getByText("Administrada com atraso")).toBeInTheDocument();
    expect(screen.getByText("Ocorrência")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ana Aguardando/ })).toHaveAttribute(
      "href",
      "/plantao?filter=overdue&residentId=r1",
    );
    expect(screen.getByRole("link", { name: /Bia Registrada/ })).toHaveAttribute(
      "href",
      "/plantao?filter=done",
    );
    expect(screen.getByRole("link", { name: /Cida Não administrada/ })).toHaveAttribute(
      "href",
      "/plantao?filter=skipped",
    );
    expect(screen.getByRole("link", { name: /Dora Dados antigos/ })).toHaveAttribute(
      "href",
      "/plantao?filter=all",
    );
    expect(screen.getByRole("link", { name: /Ana.*ver dose/i })).toBeInTheDocument();
  });
});
