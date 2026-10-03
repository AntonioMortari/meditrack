import { useEffect, useMemo, useState } from "react";

export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export function usePaginatedSearch<T>(
  items: T[],
  opts: { pageSize?: number; match: (item: T, query: string) => boolean },
) {
  const pageSize = opts.pageSize ?? 10;
  const [query, setQuery] = useState("");
  const [rawPage, setPage] = useState(1);

  const { match } = opts;
  const filtered = useMemo(() => {
    const q = normalizeText(query);
    return q ? items.filter((item) => match(item, q)) : items;
  }, [items, query, match]);

  useEffect(() => {
    setPage(1);
  }, [query]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(Math.max(1, rawPage), pageCount);
  const pageItems = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize],
  );

  return {
    query,
    setQuery,
    page,
    setPage,
    pageCount,
    pageSize,
    total: filtered.length,
    filtered,
    pageItems,
  };
}
