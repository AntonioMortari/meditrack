import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContaSection } from "@/routes/configuracoes";

const state = vi.hoisted(() => ({
  mutate: vi.fn(),
  user: {
    email: "maria@example.test",
    role: "ADMIN",
    profile: { name: "Maria" },
    mustChangePassword: false,
  },
}));
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => () => ({}) }));
vi.mock("@/lib/queries", () => ({
  useMe: () => ({ user: state.user, isPending: false }),
  useUpdateProfile: () => ({ mutateAsync: state.mutate, isPending: false }),
}));
vi.mock("@/components/ChangePasswordForm", () => ({ ChangePasswordForm: () => null }));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));

describe("edição do próprio perfil", () => {
  beforeEach(() => {
    state.mutate.mockReset();
    state.user.mustChangePassword = false;
  });

  it("permite cancelar uma edição sem enviar dados", () => {
    render(<ContaSection />);
    const name = screen.getByRole("textbox", { name: "Nome" });
    fireEvent.change(name, { target: { value: "Maria Silva" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(name).toHaveValue("Maria");
    expect(state.mutate).not.toHaveBeenCalled();
  });

  it("envia o nome aparado e apresenta falhas sem apagar a edição", async () => {
    state.mutate.mockRejectedValueOnce(new Error("Falha ao salvar"));
    render(<ContaSection />);
    const name = screen.getByRole("textbox", { name: "Nome" });
    fireEvent.change(name, { target: { value: "  Maria Silva  " } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar nome" }));
    await waitFor(() => expect(state.mutate).toHaveBeenCalledWith("Maria Silva"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Falha ao salvar");
    expect(name).toHaveValue("  Maria Silva  ");
  });

  it("bloqueia a edição até trocar uma senha temporária", () => {
    state.user.mustChangePassword = true;
    render(<ContaSection />);
    expect(screen.getByRole("textbox", { name: "Nome" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Salvar nome" })).toBeDisabled();
  });
});
