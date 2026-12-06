import { useState } from "react";
import type { TrendingCatalog } from "../catalog";
import { requestJson } from "../client-api";

export function useTrendingCatalog() {
  const [trending, setTrending] = useState<TrendingCatalog | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  async function loadCatalog() {
    setCatalogLoading(true);
    setCatalogError("");
    try {
      setTrending(await requestJson<TrendingCatalog>("/api/catalog"));
    } catch (caughtError) {
      setCatalogError((caughtError as Error).message);
      setTrending((previous) =>
        previous ? { ...previous, stale: true } : null,
      );
    } finally {
      setCatalogLoading(false);
    }
  }
  return { trending, setTrending, catalogLoading, catalogError, loadCatalog };
}
