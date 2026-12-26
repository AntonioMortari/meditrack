import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getToken, setToken } from "./auth";
import { ApiError, request, setUnauthorizedHandler } from "./http";

function mockFetch(status: number, body: unknown, headers: Record<string, string> = {}) {
  const fn = vi.fn().mockResolvedValue(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json", ...headers },
    }),
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}

/** Resolves with the ApiError a request rejects with; fails the test if it resolves. */
const failure = (p: Promise<unknown>) =>
  p.then(
    () => {
      throw new Error("expected the request to fail");
    },
    (e: unknown) => e as ApiError,
  );

describe("request", () => {
  beforeEach(() => setToken("tok"));
  afterEach(() => {
    vi.unstubAllGlobals();
    setUnauthorizedHandler(null);
  });

  it("sends the bearer token, JSON body and query string (skipping empty values)", async () => {
    const fetchMock = mockFetch(200, { ok: true });
    await request("/residents", {
      method: "POST",
      body: { a: 1 },
      query: { page: 2, q: "", status: undefined },
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/residents\?page=2$/);
    expect(init.headers.Authorization).toBe("Bearer tok");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(init.body).toBe(JSON.stringify({ a: 1 }));
  });

  it("on 401 clears the session and calls the unauthorized handler", async () => {
    mockFetch(401, { message: "Unauthorized" });
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    await expect(request("/residents")).rejects.toMatchObject({ status: 401 });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(getToken()).toBeNull();
  });

  it("does not clear a newer session when an older request returns 401", async () => {
    let resolveResponse!: (response: Response) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            resolveResponse = resolve;
          }),
      ),
    );
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    const oldRequest = request("/residents");
    setToken("new-session");
    resolveResponse(new Response(JSON.stringify({ message: "Unauthorized" }), { status: 401 }));
    await expect(oldRequest).rejects.toMatchObject({ status: 401 });
    expect(getToken()).toBe("new-session");
    expect(handler).not.toHaveBeenCalled();
  });

  it("does not run the session-expired flow when skipAuthRedirect is set (login)", async () => {
    mockFetch(401, { message: "Invalid credentials" });
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    await expect(request("/auth/login", { skipAuthRedirect: true })).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(handler).not.toHaveBeenCalled();
    expect(getToken()).toBe("tok");
  });

  it("turns a 429 into a message with the wait time", async () => {
    mockFetch(429, { message: "Too many login attempts. Try again in 900 seconds" });
    const err = await failure(request("/auth/login", { skipAuthRedirect: true }));
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(429);
    expect(err.retryAfter).toBe(900);
    expect(err.message).toContain("15 minutos");
  });

  it("prefers the Retry-After header on 429", async () => {
    mockFetch(429, { message: "slow down" }, { "retry-after": "30" });
    const err = await failure(request("/x"));
    expect(err.message).toContain("30 segundos");
  });

  it("shows validation details on 400 and a friendly message on 403", async () => {
    mockFetch(400, { message: ["name should not be empty", "room should not be empty"] });
    expect((await failure(request("/residents"))).message).toBe(
      "name should not be empty, room should not be empty",
    );

    mockFetch(403, { message: "Forbidden resource" });
    expect((await failure(request("/residents"))).message).toMatch(/permissão/);
  });

  it("reports connection failures", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const err = await failure(request("/x"));
    expect(err).toMatchObject({ status: 0 });
    expect(err.message).toMatch(/conexão/);
  });

  it("returns undefined for empty successful responses", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    await expect(request("/x", { method: "DELETE" })).resolves.toBeUndefined();
  });
});
