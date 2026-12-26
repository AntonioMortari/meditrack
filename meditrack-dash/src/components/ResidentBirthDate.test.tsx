import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ResidentForm, emptyResident } from "./ResidentForm";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="/residentes">{children}</a>,
}));
vi.mock("@/components/FormSelect", () => ({ FormSelect: () => <span /> }));

const form = (birthDateRequired?: boolean) => (
  <ResidentForm
    mode="edit"
    values={emptyResident}
    onChange={vi.fn()}
    onSubmit={vi.fn()}
    initials=""
    birthDateRequired={birthDateRequired}
  />
);

describe("data de nascimento do residente", () => {
  it("permite salvar campo ausente em registros antigos", () => {
    render(form(false));
    expect(screen.getByLabelText(/data de nascimento/i)).not.toBeRequired();
    expect(screen.getByText("Data de nascimento (opcional)")).toBeInTheDocument();
  });

  it("exige data quando o formulário não libera a ausência", () => {
    render(form());
    expect(screen.getByLabelText(/data de nascimento/i)).toBeRequired();
  });
});
