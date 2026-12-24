import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { confirmDose, reopenDose, skipDose } from "./api";
import { logout, setToken } from "./auth";
import { useDoseMutations } from "./queries";

afterEach(() => {
  vi.unstubAllGlobals();
  logout();
});

describe("revisão de dose", () => {
  it("envia a revisão observada nas três operações", async () => {
    setToken("token");
    const fetchMock = vi
      .fn()
      .mockImplementation(() => Promise.resolve(new Response("{}", { status: 200 })));
    vi.stubGlobal("fetch", fetchMock);
    await confirmDose("d1", undefined, 3);
    await skipDose("d1", "Recusou", undefined, 4);
    await reopenDose("d1", 5);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ revision: 3 });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ reason: "Recusou", revision: 4 });
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({ revision: 5 });
  });

  it("atualiza os dados quando o servidor rejeita uma revisão antiga", async () => {
    setToken("token");
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(new Response(JSON.stringify({ message: "Alterada" }), { status: 409 })),
    );
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const invalidation = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useDoseMutations(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    await act(async () => {
      await expect(
        result.current.confirm.mutateAsync({ id: "d1", revision: 3 }),
      ).rejects.toMatchObject({ status: 409 });
    });
    expect(invalidation).toHaveBeenCalledWith({ queryKey: ["doses"] });
    expect(invalidation).toHaveBeenCalledWith({ queryKey: ["residents"] });
    expect(invalidation).toHaveBeenCalledWith({ queryKey: ["reports"] });
    client.clear();
  });
});
