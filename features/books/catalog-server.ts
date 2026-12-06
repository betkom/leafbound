import { z as zod } from "zod";
import { getDb } from "../../db";
import { enrichBookFromCache } from "./book-details-server";
import { bookSchema } from "./book-schema";
import type { Book, TrendingCatalog } from "./catalog";
import { fromOpenLibrary, openLibraryDocument } from "./catalog-provider";

export const openLibraryFields =
  "key,title,author_name,isbn,subject,cover_i,first_publish_year,number_of_pages_median";
const source = {
  source: "Open Library",
  sourceUrl: "https://openlibrary.org/trending/daily",
  scope: "global",
  period: "daily",
} as const;
const cacheKey = "openlibrary:trending:daily:50";
const refreshInterval = 6 * 60 * 60 * 1000;
let pending: Promise<TrendingCatalog> | undefined;
let retryAfter = 0;

export function rememberBooks(books: Book[]) {
  const insert = getDb().prepare(
    "INSERT OR REPLACE INTO catalog_books(id,payload) VALUES(?,?)",
  );
  for (const book of books) insert.run(book.id, JSON.stringify(book));
}
export function findCatalogBook(id: string): Book | undefined {
  const row = getDb()
    .prepare("SELECT payload FROM catalog_books WHERE id=?")
    .get(id) as { payload: string } | undefined;
  return row
    ? enrichBookFromCache(bookSchema.parse(JSON.parse(row.payload)))
    : undefined;
}
function cachedCatalog(): TrendingCatalog | undefined {
  const row = getDb()
    .prepare("SELECT payload,fetched_at FROM catalog_snapshots WHERE key=?")
    .get(cacheKey) as { payload: string; fetched_at: string } | undefined;
  if (!row) return;
  return {
    ...source,
    books: zod
      .array(bookSchema)
      .parse(JSON.parse(row.payload))
      .map(enrichBookFromCache),
    fetchedAt: row.fetched_at,
    stale: false,
  };
}
function isFresh(cached: TrendingCatalog) {
  if (!cached.fetchedAt) return false;
  const now = new Date(Date.now());
  return (
    now.getTime() - Date.parse(cached.fetchedAt) < refreshInterval &&
    cached.fetchedAt.slice(0, 10) === now.toISOString().slice(0, 10)
  );
}
function unavailable(cached?: TrendingCatalog): TrendingCatalog {
  return {
    ...source,
    books: cached?.books || [],
    fetchedAt: cached?.fetchedAt || null,
    stale: true,
    notice: cached
      ? "The latest trending list is unavailable. Showing the last saved list from Open Library."
      : "Trending books are unavailable right now. You can still search for books and use your shelf.",
  };
}
async function refresh(cached?: TrendingCatalog): Promise<TrendingCatalog> {
  try {
    const url = new URL("https://openlibrary.org/trending/daily.json");
    url.search = new URLSearchParams({
      limit: "50",
      fields: openLibraryFields,
    }).toString();
    const response = await fetch(url, {
      headers: { "User-Agent": "Leafbound/1.0 (book discovery)" },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    const data = zod
      .object({ works: zod.array(zod.unknown()).max(1000) })
      .parse(await response.json());
    const books: Book[] = [];
    for (const item of data.works) {
      const parsed = openLibraryDocument.safeParse(item);
      if (!parsed.success) continue;
      const book = enrichBookFromCache(fromOpenLibrary(parsed.data));
      if (!books.some((candidateBook) => candidateBook.id === book.id))
        books.push(book);
      if (books.length === 50) break;
    }
    if (!books.length) throw Error("No usable books in the trending response");
    const fetchedAt = new Date(Date.now()).toISOString();
    rememberBooks(books);
    getDb()
      .prepare(
        "INSERT OR REPLACE INTO catalog_snapshots(key,payload,fetched_at) VALUES(?,?,?)",
      )
      .run(cacheKey, JSON.stringify(books), fetchedAt);
    retryAfter = 0;
    return { ...source, books, fetchedAt, stale: false };
  } catch (error) {
    // Do not replace the last good snapshot with an error or an empty response.
    console.warn(
      "Open Library trending refresh failed:",
      error instanceof Error ? error.message : "Unknown provider error",
    );
    retryAfter = Date.now() + 60000;
    return unavailable(cached);
  }
}
export async function getTrendingCatalog(): Promise<TrendingCatalog> {
  const cached = cachedCatalog();
  if (cached && isFresh(cached)) return cached;
  if (Date.now() < retryAfter) return unavailable(cached);
  if (pending) return pending;
  pending = refresh(cached);
  try {
    return await pending;
  } finally {
    pending = undefined;
  }
}
