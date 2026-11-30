import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SkipDoseDialog } from "./SkipDoseDialog";

const setup = () => {
  const onSubmit = vi.fn();
  render(
    <SkipDoseDialog open title="Losartana para Maria" onClose={() => {}} onSubmit={onSubmit} />,
  );
  return { onSubmit, submit: () => screen.getByRole("button", { name: "Registrar" }) };
};

describe("SkipDoseDialog", () => {
  it("requires a reason before it can be registered", async () => {
    const { submit, onSubmit } = setup();
    expect(submit()).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Residente recusou" }));
    expect(submit()).toBeEnabled();
    await userEvent.click(submit());
    expect(onSubmit).toHaveBeenCalledWith("Residente recusou", undefined);
  });

  it("'Outro' needs a typed reason and sends the observation", async () => {
    const { submit, onSubmit } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Outro" }));
    expect(submit()).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Descreva o motivo"), "Cirurgia hoje");
    await userEvent.type(screen.getByLabelText("Observação"), "avisar enfermeira");
    await userEvent.click(submit());
    expect(onSubmit).toHaveBeenCalledWith("Cirurgia hoje", "avisar enfermeira");
  });
});
