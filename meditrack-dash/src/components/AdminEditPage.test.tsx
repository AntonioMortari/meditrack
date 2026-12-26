import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EditAdminPage } from "@/routes/admins.$id.edit";

const state = vi.hoisted(() => ({ query: {} as Record<string, unknown> }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => () => ({ useParams: () => ({ id: "u1" }) }),
  useNavigate: () => vi.fn(),
}));
vi.mock("@/components/AdminShell", () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/RequireAction", () => ({
  RequireAction: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/AdminForm", () => ({ AdminForm: () => <div>FORMULÁRIO ADMIN</div> }));
vi.mock("@/lib/queries", () => ({
  useAdmin: () => state.query,
  useAdminMutations: () => ({ update: { isPending: false } }),
}));

describe("admin edit safety", () => {
  beforeEach(() => {
    state.query = { isPending: false, isError: false, refetch: vi.fn() };
  });
  it("does not show an editable form while loading or after an error", () => {
    state.query = { ...state.query, isPending: true };
    const { rerender } = render(<EditAdminPage />);
    expect(screen.queryByText("FORMULÁRIO ADMIN")).not.toBeInTheDocument();
    state.query = { isPending: false, isError: true, error: new Error("Falha"), refetch: vi.fn() };
    rerender(<EditAdminPage />);
    expect(screen.getByRole("alert")).toHaveTextContent("Falha");
    expect(screen.queryByText("FORMULÁRIO ADMIN")).not.toBeInTheDocument();
  });
  it("refuses to show the admin form for an ordinary user", () => {
    state.query = {
      ...state.query,
      data: { id: "u1", role: "USER", email: "u@example.test", profile: null },
    };
    render(<EditAdminPage />);
    expect(screen.getByRole("alert")).toHaveTextContent("não é de administrador");
    expect(screen.queryByText("FORMULÁRIO ADMIN")).not.toBeInTheDocument();
  });
});
