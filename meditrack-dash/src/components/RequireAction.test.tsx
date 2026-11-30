import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RequireAction } from "./RequireAction";

const useMe = vi.fn();
vi.mock("@/lib/queries", () => ({ useMe: () => useMe() }));
// The shell needs router and query providers; only its title matters here.
vi.mock("@/components/AdminShell", () => ({
  AdminShell: ({ title, children }: { title: string; children?: React.ReactNode }) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

describe("RequireAction", () => {
  beforeEach(() => useMe.mockReset());

  it("renders children when the role is allowed", () => {
    useMe.mockReturnValue({ isPending: false, can: () => true });
    render(<RequireAction action="admin:manage">secret</RequireAction>);
    expect(screen.getByText("secret")).toBeInTheDocument();
  });

  it("shows the restricted page when the role is not allowed", () => {
    useMe.mockReturnValue({ isPending: false, can: () => false });
    render(<RequireAction action="admin:manage">secret</RequireAction>);
    expect(screen.queryByText("secret")).not.toBeInTheDocument();
    expect(screen.getByText("Acesso restrito")).toBeInTheDocument();
  });

  it("does not flash restricted content while the user is loading", () => {
    useMe.mockReturnValue({ isPending: true, can: () => false });
    render(<RequireAction action="admin:manage">secret</RequireAction>);
    expect(screen.queryByText("secret")).not.toBeInTheDocument();
    expect(screen.queryByText("Acesso restrito")).not.toBeInTheDocument();
  });
});
