import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useDoses } from "./queries";
import * as api from "./api";

vi.mock("./api", () => ({ getDoses: vi.fn() }));

describe("useDoses", () => {
  it("does not present the previous day's doses under the new date while loading", async () => {
    const first = { items: [{ id: "dose-previous-day" }] };
    vi.mocked(api.getDoses)
      .mockResolvedValueOnce(first as never)
      .mockImplementationOnce(() => new Promise(() => {}));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result, rerender, unmount } = renderHook(({ date }) => useDoses({ date }), {
      initialProps: { date: "2026-12-21" },
      wrapper,
    });
    await waitFor(() => expect(result.current.data).toEqual(first));
    rerender({ date: "2026-12-22" });
    expect(result.current.data).toBeUndefined();
    expect(result.current.isPending).toBe(true);
    unmount();
    client.clear();
  });
});
