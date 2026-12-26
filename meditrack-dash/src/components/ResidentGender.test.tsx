import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ResidentForm, emptyResident } from "./ResidentForm";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="/residentes">{children}</a>,
}));
vi.mock("@/components/FormSelect", () => ({
  FormSelect: ({
    value,
    onChange,
    options,
  }: {
    value: string;
    onChange: (v: string) => void;
    options: { value: string; label: string }[];
  }) => (
    <select value={value} onChange={(event) => onChange(event.target.value)}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  ),
}));

function Form() {
  const [values, setValues] = useState(emptyResident);
  return (
    <ResidentForm
      mode="edit"
      values={values}
      onChange={setValues}
      onSubmit={(event) => event.preventDefault()}
      initials=""
    />
  );
}

describe("gênero do residente", () => {
  it("inicia não informado e permite escolher e limpar a informação", () => {
    render(<Form />);
    const select = screen.getByRole("combobox", { name: /gênero/i });
    expect(select).toHaveValue("not-informed");
    fireEvent.change(select, { target: { value: "Masculino" } });
    expect(select).toHaveValue("Masculino");
    fireEvent.change(select, { target: { value: "not-informed" } });
    expect(select).toHaveValue("not-informed");
  });
});
