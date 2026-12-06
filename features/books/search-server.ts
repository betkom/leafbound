import { z as zod } from "zod";
import type { Book } from "./catalog";
import {
  fromGoogle,
  fromOpenLibrary,
  googleDocument,
  openLibraryDocument,
} from "./catalog-provider";
import { openLibraryFields, rememberBooks } from "./catalog-server";

export async function searchBooks(
  query: string,
  country = "CA",
): Promise<{ books: Book[]; notice?: string }> {
  try {
    const key = process.env.GOOGLE_BOOKS_API_KEY;
    const url = new URL("https://www.googleapis.com/books/v1/volumes");
    url.search = new URLSearchParams({
      q: query,
      maxResults: "16",
      printType: "books",
      country,
      ...(key ? { key } : {}),
    }).toString();
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    const data = zod
      .object({ items: zod.array(zod.unknown()).default([]) })
      .parse(await response.json());
    const books: Book[] = [];
    for (const item of data.items) {
      const parsed = googleDocument.safeParse(item);
      if (parsed.success) books.push(fromGoogle(parsed.data));
    }
    if (books.length) {
      const unique = deduplicate(books);
      rememberBooks(unique);
      return { books: unique };
    }
  } catch {
    console.warn("Google Books search unavailable; trying Open Library.");
  }
  try {
    const url = new URL("https://openlibrary.org/search.json");
    url.search = new URLSearchParams({
      q: query,
      limit: "16",
      fields: openLibraryFields,
      lang: "en",
    }).toString();
    const response = await fetch(url, {
      headers: { "User-Agent": "Leafbound/1.0 (book discovery)" },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    const data = zod
      .object({ docs: zod.array(zod.unknown()) })
      .parse(await response.json());
    const books: Book[] = [];
    for (const doc of data.docs) {
      const parsed = openLibraryDocument.safeParse(doc);
      if (parsed.success) books.push(fromOpenLibrary(parsed.data));
    }
    const unique = deduplicate(books);
    rememberBooks(unique);
    return { books: unique, notice: "Catalog results from Open Library." };
  } catch {
    console.warn("Open Library book search unavailable.");
    return {
      books: [],
      notice:
        "Live catalog search is unavailable right now. Your saved shelf remains available.",
    };
  }
}
function deduplicate(books: Book[]) {
  const ids = new Set<string>();
  const isbns = new Set<string>();
  return books.filter((book) => {
    if (ids.has(book.id) || (book.isbn && isbns.has(book.isbn))) return false;
    ids.add(book.id);
    if (book.isbn) isbns.add(book.isbn);
    return true;
  });
}
