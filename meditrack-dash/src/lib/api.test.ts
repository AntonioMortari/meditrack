import { describe, expect, it, vi } from "vitest";
import { fetchAllPages } from "./api";

describe("fetchAllPages", () => {
  it("walks every page and concatenates the items", async () => {
    const load = vi.fn(async (page: number) => ({
      items: [page * 10, page * 10 + 1],
      pageCount: 3,
    }));
    await expect(fetchAllPages(load)).resolves.toEqual([10, 11, 20, 21, 30, 31]);
    expect(load).toHaveBeenCalledTimes(3);
  });

  it("stops after one request when there is a single page", async () => {
    const load = vi.fn(async () => ({ items: ["a"], pageCount: 1 }));
    await fetchAllPages(load);
    expect(load).toHaveBeenCalledTimes(1);
  });
});
