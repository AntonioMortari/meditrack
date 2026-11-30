import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ChangePasswordForm } from "./ChangePasswordForm";

const mutateAsync = vi.fn();
vi.mock("@/lib/queries", () => ({ useChangePassword: () => ({ mutateAsync, isPending: false }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

async function fill(current: string, next: string, confirm: string) {
  await userEvent.type(screen.getByLabelText(/senha (atual|temporária)/i), current);
  await userEvent.type(screen.getByLabelText(/^Nova senha/), next);
  await userEvent.type(screen.getByLabelText("Confirmar nova senha"), confirm);
  await userEvent.click(screen.getByRole("button", { name: /Alterar senha/ }));
}

describe("ChangePasswordForm", () => {
  beforeEach(() => mutateAsync.mockReset());

  it("blocks a mismatching confirmation without calling the API", async () => {
    render(<ChangePasswordForm />);
    await fill("old-password", "new-password-1", "new-password-2");
    expect(screen.getByRole("alert")).toHaveTextContent("confirmação");
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("blocks reusing the current password", async () => {
    render(<ChangePasswordForm />);
    await fill("same-password", "same-password", "same-password");
    expect(screen.getByRole("alert")).toHaveTextContent("diferente");
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("sends current and new password, and shows server errors", async () => {
    mutateAsync.mockRejectedValueOnce(new Error("A senha atual está incorreta."));
    render(<ChangePasswordForm />);
    await fill("old-password", "new-password-1", "new-password-1");
    expect(mutateAsync).toHaveBeenCalledWith({ current: "old-password", next: "new-password-1" });
    expect(await screen.findByRole("alert")).toHaveTextContent("incorreta");
  });

  it("labels the first field as the temporary password when forced", () => {
    render(<ChangePasswordForm forced />);
    expect(screen.getByLabelText("Senha temporária")).toBeInTheDocument();
  });
});
