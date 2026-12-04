import { z } from "zod";
import { getDb } from "../../db";
import type { Book, BookDetails } from "./catalog";
import {
  genreFor,
  googleDocument,
  normalizeSubjects,
} from "./catalog-provider";

const sourceSchema = z.object({
  name: z.enum(["Open Library", "Google Books"]),
  url: z.string().url(),
});
const metadataSchema = z.object({
  description: z.string().max(4000),
  subjects: z.array(z.string().max(100)).max(100),
  sources: z.array(sourceSchema),
  fetchedAt: z.string().datetime().nullable(),
  stale: z.boolean(),
  notice: z.string().optional(),
});
type Metadata = z.infer<typeof metadataSchema>;
const description = z
  .union([z.string(), z.object({ value: z.string() })])
  .optional();
const workSchema = z.object({
  key: z.string().regex(/^\/works\/OL\d+W$/),
  description,
  subjects: z.array(z.string()).optional(),
});
const editionSchema = z.object({
  description,
  subjects: z.array(z.string()).optional(),
  works: z
    .array(z.object({ key: z.string().regex(/^\/works\/OL\d+W$/) }))
    .optional(),
});
const pending = new Map<string, Promise<Metadata>>();
const day = 24 * 60 * 60 * 1000;

// Metadata is rendered as text. Remove markup, preserving paragraph breaks.
function plainText(value: string | { value: string } | undefined) {
  const text = typeof value === "string" ? value : value?.value || "";
  return text
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<\/(?:p|div|li)>|<br\s*\/?>/gi, "\n\n")
    .replace(/<[^>]*>/g, "")
    .replace(
      /&(?:amp|lt|gt|quot|apos|nbsp);/g,
      (entity) =>
        ({
          "&amp;": "&",
          "&lt;": "<",
          "&gt;": ">",
          "&quot;": '"',
          "&apos;": "'",
          "&nbsp;": " ",
        })[entity] || entity,
    )
    .trim()
    .slice(0, 4000);
}
function readMetadata(id: string) {
  const row = getDb()
    .prepare("SELECT payload,expires_at FROM book_details WHERE book_id=?")
    .get(id) as { payload: string; expires_at: number } | undefined;
  return row
    ? {
        data: metadataSchema.parse(JSON.parse(row.payload)),
        expiresAt: row.expires_at,
      }
    : undefined;
}
function merge(book: Book, metadata?: Metadata): Book {
  if (!metadata) return book;
  const subjects = normalizeSubjects([
    ...metadata.subjects,
    ...(book.subjects || []),
  ]);
  return {
    ...book,
    description: metadata.description || book.description,
    subjects,
    genre: book.genre === "Unclassified" ? genreFor(subjects) : book.genre,
  };
}
export function enrichBookFromCache(book: Book): Book {
  return merge(book, readMetadata(book.id)?.data);
}
async function fetchJson(url: URL | string) {
  const response = await fetch(url, {
    headers: { "User-Agent": "Leafbound/1.0 (book details)" },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw Error(`HTTP ${response.status}`);
  return response.json() as Promise<unknown>;
}
async function refresh(book: Book, cached?: Metadata): Promise<Metadata> {
  let synopsis = "";
  const subjects: string[] = [];
  const sources: Metadata["sources"] = [];
  let successes = 0;
  let failures = 0;
  const openLibrary = async () => {
    try {
      const workId = /^openlibrary-(OL\d+W)$/.exec(book.id)?.[1];
      let workKey = workId ? `/works/${workId}` : undefined;
      if (!workKey) {
        const edition = editionSchema.parse(
          await fetchJson(`https://openlibrary.org/isbn/${book.isbn}.json`),
        );
        synopsis ||= plainText(edition.description);
        subjects.push(...(edition.subjects || []));
        sources.push({
          name: "Open Library",
          url: `https://openlibrary.org/isbn/${book.isbn}`,
        });
        successes++;
        workKey = edition.works?.[0]?.key;
      }
      if (workKey) {
        const work = workSchema.parse(
          await fetchJson(`https://openlibrary.org${workKey}.json`),
        );
        if (work.key !== workKey) throw Error("Work ID mismatch");
        synopsis ||= plainText(work.description);
        subjects.push(...(work.subjects || []));
        sources.push({
          name: "Open Library",
          url: `https://openlibrary.org${workKey}`,
        });
        successes++;
      }
    } catch {
      failures++;
      console.warn("Open Library book details unavailable for", book.id);
    }
  };
  const google = async () => {
    try {
      const volumeId = /^google-([a-zA-Z0-9_-]+)$/.exec(book.id)?.[1];
      const url = new URL(
        "https://www.googleapis.com/books/v1/volumes" +
          (volumeId ? `/${volumeId}` : ""),
      );
      if (volumeId) url.searchParams.set("projection", "full");
      else {
        url.searchParams.set("q", `isbn:${book.isbn}`);
        url.searchParams.set("maxResults", "5");
      }
      if (process.env.GOOGLE_BOOKS_API_KEY)
        url.searchParams.set("key", process.env.GOOGLE_BOOKS_API_KEY);
      const raw = await fetchJson(url);
      const items = volumeId
        ? [raw]
        : z.object({ items: z.array(z.unknown()).default([]) }).parse(raw)
            .items;
      let matched = false;
      for (const item of items) {
        const parsed = googleDocument.safeParse(item);
        if (!parsed.success) continue;
        const volume = parsed.data;
        if (
          volumeId
            ? volume.id !== volumeId
            : !volume.volumeInfo.industryIdentifiers?.some(
                (i) => i.identifier === book.isbn,
              )
        )
          continue;
        matched = true;
        synopsis ||= plainText(volume.volumeInfo.description);
        subjects.push(...(volume.volumeInfo.categories || []));
        sources.push({
          name: "Google Books",
          url: `https://books.google.com/books?id=${encodeURIComponent(volume.id)}`,
        });
        break;
      }
      if (volumeId && !matched)
        throw Error("Volume ID mismatch or invalid volume");
      successes++;
    } catch {
      failures++;
      console.warn("Google Books book details unavailable for", book.id);
    }
  };
  if (book.id.startsWith("openlibrary-")) {
    await openLibrary();
    if ((!synopsis || !subjects.length) && book.isbn) await google();
  } else {
    await google();
    if ((!synopsis || !subjects.length) && book.isbn) await openLibrary();
  }
  const fresh = successes > 0;
  const metadata: Metadata = {
    description: synopsis || cached?.description || "",
    subjects: normalizeSubjects([...subjects, ...(cached?.subjects || [])]),
    sources: [
      ...new Map(
        [...sources, ...(cached?.sources || [])].map((s) => [s.url, s]),
      ).values(),
    ],
    fetchedAt: fresh
      ? new Date(Date.now()).toISOString()
      : cached?.fetchedAt || null,
    stale: !fresh || (!!failures && !synopsis && !!cached?.description),
    ...(!fresh
      ? {
          notice:
            "Book details could not be refreshed. Showing any previously available information.",
        }
      : failures
        ? {
            notice:
              "Some book details could not be retrieved. You can try again later.",
          }
        : {}),
  };
  const ttl = failures ? 60000 : synopsis ? 7 * day : day;
  getDb()
    .prepare(
      "INSERT OR REPLACE INTO book_details(book_id,payload,expires_at) VALUES(?,?,?)",
    )
    .run(book.id, JSON.stringify(metadata), Date.now() + ttl);
  return metadata;
}
export async function getBookDetails(book: Book): Promise<BookDetails> {
  const cached = readMetadata(book.id);
  let metadata: Metadata;
  if (cached && cached.expiresAt > Date.now()) metadata = cached.data;
  else {
    let request = pending.get(book.id);
    if (!request) {
      request = refresh(book, cached?.data).finally(() =>
        pending.delete(book.id),
      );
      pending.set(book.id, request);
    }
    metadata = await request;
  }
  return {
    book: merge(book, metadata),
    fetchedAt: metadata.fetchedAt,
    stale: metadata.stale,
    sources: metadata.sources,
    ...(metadata.notice ? { notice: metadata.notice } : {}),
  };
}
