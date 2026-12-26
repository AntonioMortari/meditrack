import { afterEach, describe, expect, it, vi } from "vitest";
import { signOut } from "./api";
import { getToken, logout, setToken } from "./auth";

afterEach(() => {
  vi.unstubAllGlobals();
  logout();
});

describe("signOut", () => {
  it("preserva uma sessão nova quando a revogação anterior termina", async () => {
    setToken("old-session");
    let resolveResponse!: (response: Response) => void;
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveResponse = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const pending = signOut();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ headers: { Authorization: "Bearer old-session" } }),
    );
    setToken("new-session");
    resolveResponse(new Response(null, { status: 204 }));
    await expect(pending).resolves.toBe(false);
    expect(getToken()).toBe("new-session");
  });

  it("encerra a sessão local mesmo sem conexão", async () => {
    setToken("old-session");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    await expect(signOut()).resolves.toBe(true);
    expect(getToken()).toBeNull();
  });
});
