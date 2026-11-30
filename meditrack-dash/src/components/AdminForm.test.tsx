import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { AdminForm, type AdminFormValues } from "./AdminForm";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function Harness({ mode }: { mode: "create" | "edit" }) {
  const [values, setValues] = useState<AdminFormValues>({
    name: "",
    email: "",
    role: "Admin",
    password: "",
  });
  return (
    <AdminForm
      mode={mode}
      values={values}
      onChange={setValues}
      onSubmit={(e) => e.preventDefault()}
      initials=""
    />
  );
}

describe("AdminForm password", () => {
  it("is required when creating and never prefilled with a default", () => {
    render(<Harness mode="create" />);
    const input = screen.getByPlaceholderText(/Mínimo de 8/);
    expect(input).toBeRequired();
    expect(input).toHaveValue("");
  });

  it("is optional when editing", () => {
    render(<Harness mode="edit" />);
    expect(screen.getByPlaceholderText(/Mínimo de 8/)).not.toBeRequired();
  });

  it("generates a random 12 character password and reveals it", async () => {
    render(<Harness mode="create" />);
    await userEvent.click(screen.getByRole("button", { name: /Gerar senha/ }));
    const input = screen.getByPlaceholderText(/Mínimo de 8/) as HTMLInputElement;
    expect(input.value).toHaveLength(12);
    expect(input.type).toBe("text");
  });
});
