import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { InstitutionSettings } from "./InstitutionSettings";
import * as api from "@/lib/api";

vi.mock("@/lib/api", () => ({ getInstitution: vi.fn(), saveInstitution: vi.fn() }));
vi.mock("@/lib/queries", () => ({ useMe: () => ({ can: () => true }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));

describe("InstitutionSettings", () => {
  beforeEach(() => vi.resetAllMocks());
  it("saves the edited institution details", async () => {
    vi.mocked(api.getInstitution).mockResolvedValue(null);
    vi.mocked(api.saveInstitution).mockImplementation(async (data) => data);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <InstitutionSettings />
      </QueryClientProvider>,
    );
    const name = await screen.findByLabelText("Nome");
    fireEvent.change(name, { target: { value: "Casa Azul" } });
    fireEvent.change(screen.getByLabelText("Telefone"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar dados" }));
    await waitFor(() =>
      expect(vi.mocked(api.saveInstitution).mock.calls[0]?.[0]).toEqual({
        name: "Casa Azul",
        email: null,
        phone: "123456",
        address: null,
      }),
    );
  });
});
