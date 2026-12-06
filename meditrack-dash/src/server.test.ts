import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { gunzipSync, gzipSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import server from "./server";

// Upstream stand-in for the API: compresses big JSON bodies like Express' compression does.
const big = JSON.stringify({
  items: Array.from({ length: 200 }, (_, i) => ({ id: i, name: `Item ${i}` })),
});
let upstream: Server;
let apiUrl: string;

beforeAll(async () => {
  upstream = createServer((req, res) => {
    if (req.headers["accept-encoding"]?.includes("gzip")) {
      const body = gzipSync(big);
      res.writeHead(200, {
        "content-type": "application/json",
        "content-encoding": "gzip",
        "content-length": body.length,
      });
      res.end(body);
    } else {
      res.writeHead(200, {
        "content-type": "application/json",
        "content-length": Buffer.byteLength(big),
      });
      res.end(big);
    }
  });
  await new Promise<void>((resolve) => upstream.listen(0, "127.0.0.1", resolve));
  apiUrl = `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`;
});

afterAll(() => new Promise<void>((resolve) => upstream.close(() => resolve())));

describe("proxy /api", () => {
  it("returns a body that matches its own headers when upstream gzips", async () => {
    const response = await server.fetch(
      new Request("http://painel.test/api/anything", { headers: { "accept-encoding": "gzip" } }),
      { API_URL: apiUrl },
      {},
    );
    expect(response.status).toBe(200);
    const encoding = response.headers.get("content-encoding");
    const length = response.headers.get("content-length");
    const raw = new Uint8Array(await response.arrayBuffer());
    // Either the body is still encoded and the header says so, or the header is gone.
    if (encoding === "gzip") {
      expect(JSON.parse(new TextDecoder().decode(gunzipSync(raw)))).toBeTruthy();
    } else {
      expect(encoding).toBeNull();
      expect(JSON.parse(new TextDecoder().decode(raw)).items).toHaveLength(200);
    }
    if (length) expect(Number(length)).toBe(raw.length);
  });
});
