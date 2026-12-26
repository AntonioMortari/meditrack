import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EditProfessionalPage } from "@/routes/equipe.$id.edit";
import { EditResidentPage } from "@/routes/residentes.$id.edit";

const state = vi.hoisted(() => ({ id: "1", query: {} as Record<string, unknown> }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => () => ({ useParams: () => ({ id: state.id }) }),
  useNavigate: () => vi.fn(),
}));
vi.mock("@/components/AdminShell", () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/RequireAction", () => ({
  RequireAction: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/ui/alert-dialog", () => {
  const Wrapper = ({ children }: { children: React.ReactNode }) => <div>{children}</div>;
  return Object.fromEntries(
    [
      "AlertDialog",
      "AlertDialogAction",
      "AlertDialogCancel",
      "AlertDialogContent",
      "AlertDialogDescription",
      "AlertDialogFooter",
      "AlertDialogHeader",
      "AlertDialogTitle",
    ].map((name) => [name, Wrapper]),
  );
});
vi.mock("@/components/ProfessionalForm", () => ({
  emptyProfessional: { name: "" },
  ProfessionalForm: ({
    values,
    onChange,
  }: {
    values: { name: string };
    onChange: (v: { name: string }) => void;
  }) => (
    <input
      aria-label="Nome profissional"
      value={values.name}
      onChange={(e) => onChange({ name: e.target.value })}
    />
  ),
}));
vi.mock("@/components/ResidentForm", () => ({
  emptyResident: { name: "" },
  ResidentForm: ({
    values,
    onChange,
  }: {
    values: { name: string };
    onChange: (v: { name: string }) => void;
  }) => (
    <input
      aria-label="Nome residente"
      value={values.name}
      onChange={(e) => onChange({ name: e.target.value })}
    />
  ),
}));
vi.mock("@/lib/professional-mapper", () => ({
  mapApiToProfessionalForm: (v: { name: string }) => ({ name: v.name }),
  mapProfessionalFormToApi: vi.fn(),
}));
vi.mock("@/lib/resident-mapper", () => ({
  initialsOf: () => "",
  mapApiToResidentForm: (v: { name: string }) => ({ name: v.name }),
  mapResidentFormToApi: vi.fn(),
}));
vi.mock("@/lib/queries", () => ({
  useProfessional: () => state.query,
  useResident: () => state.query,
  useProfessionalMutations: () => ({ update: {}, remove: {} }),
  useResidentMutations: () => ({ update: {} }),
}));

describe.each([
  { name: "profissional", Component: EditProfessionalPage, label: "Nome profissional" },
  { name: "residente", Component: EditResidentPage, label: "Nome residente" },
])("edição de $name", ({ Component, label }) => {
  beforeEach(() => {
    state.id = "1";
    state.query = { isPending: true, isError: false, refetch: vi.fn() };
  });

  it("aguarda os dados, permite nova tentativa e preserva edições em atualizações", () => {
    const retry = vi.fn();
    const { rerender } = render(<Component />);
    expect(screen.queryByLabelText(label)).not.toBeInTheDocument();

    state.query = { isPending: false, isError: true, error: new Error("Falha"), refetch: retry };
    rerender(<Component />);
    expect(screen.getByRole("alert")).toHaveTextContent("Falha");
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(retry).toHaveBeenCalledOnce();
    expect(screen.queryByLabelText(label)).not.toBeInTheDocument();

    state.query = { isPending: false, isError: false, data: { id: "1", name: "Original" } };
    rerender(<Component />);
    expect(screen.getByLabelText(label)).toHaveValue("Original");
    fireEvent.change(screen.getByLabelText(label), { target: { value: "Edição" } });
    state.query = { ...state.query, data: { id: "1", name: "Atualização" } };
    rerender(<Component />);
    expect(screen.getByLabelText(label)).toHaveValue("Edição");

    state.id = "2";
    state.query = { isPending: true, isError: false };
    rerender(<Component />);
    expect(screen.queryByLabelText(label)).not.toBeInTheDocument();
    state.query = { isPending: false, isError: false, data: { id: "2", name: "Outro" } };
    rerender(<Component />);
    expect(screen.getByLabelText(label)).toHaveValue("Outro");
  });
});
