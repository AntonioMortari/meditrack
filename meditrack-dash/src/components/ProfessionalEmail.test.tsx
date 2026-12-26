import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProfessionalForm, emptyProfessional } from "./ProfessionalForm";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="/equipe">{children}</a>,
}));
vi.mock("@/components/FormSelect", () => ({ FormSelect: () => <span /> }));

const form = (emailRequired?: boolean) => (
  <ProfessionalForm
    mode="edit"
    values={emptyProfessional}
    onChange={vi.fn()}
    onSubmit={vi.fn()}
    initials=""
    emailRequired={emailRequired}
  />
);

describe("e-mail de profissionais", () => {
  it("permite campo ausente em registros antigos", () => {
    render(form(false));
    expect(screen.getByRole("textbox", { name: /e-mail/i })).not.toBeRequired();
    expect(screen.getByText("E-mail (opcional)")).toBeInTheDocument();
  });

  it("exige o campo quando a ausência não foi liberada", () => {
    render(form());
    expect(screen.getByRole("textbox", { name: /e-mail/i })).toBeRequired();
  });
});
