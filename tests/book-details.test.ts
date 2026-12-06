import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { getDb } from "../db";
import { getBookDetails } from "../features/books/book-details-server";
import type { Book } from "../features/books/catalog";
import {
  findCatalogBook,
  getTrendingCatalog,
  rememberBooks,
} from "../features/books/catalog-server";
import { readProfile, writeProfile } from "../features/books/profile-server";
import { defaults } from "../features/books/recommendations";
import { sessionCookie } from "../server/auth/session";
import { handleApi } from "../server/router";

const folder = await mkdtemp(path.join(tmpdir(), "leafbound-details-"));
process.env.DATABASE_PATH = path.join(folder, "details.db");
process.env.APP_ORIGIN = "http://localhost:3000";
const originalFetch = globalThis.fetch;
const realNow = Date.now;
let now = Date.parse("2026-12-04T12:00:00Z");
Date.now = () => now;
let down = false;
const calls: string[] = [];
const base: Book = {
  id: "openlibrary-OL11W",
  title: "A Live Book",
  author: "Example Writer",
  isbn: "9780593135204",
  genre: "Unclassified",
  subjects: [],
  tags: [],
  description: "",
  pages: 0,
  year: 0,
  color: "#657d66",
};
const googleVolume = (id: string, description: string, isbn = base.isbn) => ({
  id,
  volumeInfo: {
    title: "A Live Book",
    description,
    categories: ["Fiction", "Friendship"],
    industryIdentifiers: [{ type: "ISBN_13", identifier: isbn }],
  },
});
globalThis.fetch = (async (input) => {
  const url = new URL(String(input));
  calls.push(url.pathname + url.searchParams.get("q"));
  if (down) return new Response(null, { status: 503 });
  if (url.pathname === "/works/OL11W.json")
    return Response.json({
      key: "/works/OL11W",
      description: {
        value:
          "<p>A thoughtful &amp; hopeful story.</p><p>Another paragraph.</p>",
      },
      subjects: ["Fiction", "Friendship", "friendship"],
    });
  if (url.pathname === "/works/OL12W.json")
    return Response.json({
      key: "/works/OL12W",
      description: "A plain string synopsis.",
      subjects: ["Fantasy"],
    });
  if (
    url.pathname === "/works/OL13W.json" ||
    url.pathname === "/works/OL14W.json"
  )
    return Response.json({ key: url.pathname.replace(".json", "") });
  if (url.pathname === "/works/OL15W.json")
    return Response.json({
      key: "/works/OL999W",
      description: "Must not use a mismatched work",
      subjects: [],
    });
  if (url.pathname === "/books/v1/volumes") {
    assert.equal(url.searchParams.get("q"), `isbn:${base.isbn}`);
    return Response.json({
      items: [
        googleVolume("wrong", "Wrong book synopsis", "9780316556347"),
        googleVolume("matching", "<p>Exact ISBN fallback synopsis.</p>"),
      ],
    });
  }
  if (url.pathname === "/books/v1/volumes/volume1") {
    assert.equal(url.searchParams.get("projection"), "full");
    return Response.json(
      googleVolume("volume1", "A full Google volume synopsis."),
    );
  }
  if (url.pathname === "/books/v1/volumes/volume2")
    return Response.json(googleVolume("volume2", ""));
  if (url.pathname === `/isbn/${base.isbn}.json`)
    return Response.json({ works: [{ key: "/works/OL12W" }] });
  throw Error("Unexpected provider request: " + url.pathname);
}) as typeof fetch;
const request = (id: string, cookie = "") =>
  new Request(
    `http://localhost:3000/api/books/details?id=${encodeURIComponent(id)}`,
    { headers: { Cookie: cookie } },
  );
try {
  assert.equal((await handleApi(request(base.id))).status, 401);
  assert.equal(calls.length, 0);
  const userId = randomUUID();
  getDb()
    .prepare(
      "INSERT INTO accounts(id,google_sub,email,name,created_at) VALUES(?,?,?,?,?)",
    )
    .run(
      userId,
      userId,
      "details@example.test",
      "Details Reader",
      new Date(now).toISOString(),
    );
  const cookie = sessionCookie(request(base.id), userId).split(";")[0];
  assert.equal(
    (await handleApi(request("openlibrary-../../private", cookie))).status,
    400,
  );
  assert.equal(
    (await handleApi(request("openlibrary-OL9999W", cookie))).status,
    404,
  );
  assert.equal(
    calls.length,
    0,
    "Invalid and unknown IDs must not trigger provider calls",
  );
  rememberBooks([base]);
  const [first, concurrent] = await Promise.all([
    getBookDetails(base),
    getBookDetails(base),
  ]);
  assert.deepEqual(first, concurrent);
  assert.equal(
    calls.length,
    1,
    "Concurrent detail views must share the provider lookup",
  );
  assert.equal(
    first.book.description,
    "A thoughtful & hopeful story.\n\nAnother paragraph.",
  );
  assert.deepEqual(first.book.subjects, ["fiction", "friendship"]);
  assert.equal(first.book.genre, "Literary fiction");
  assert.equal(first.sources[0].name, "Open Library");
  assert.equal(first.stale, false);
  const response = await handleApi(request(base.id, cookie));
  assert.equal(response.status, 200);
  assert.equal(
    (await response.json()).book.description,
    first.book.description,
  );
  assert.equal(calls.length, 1, "Repeated opens must use the persistent cache");

  // Replacing lightweight discovery records must preserve separately cached full details.
  rememberBooks([base]);
  assert.equal(findCatalogBook(base.id)?.description, first.book.description);
  getDb()
    .prepare(
      "INSERT INTO catalog_snapshots(key,payload,fetched_at) VALUES(?,?,?)",
    )
    .run(
      "openlibrary:trending:daily:50",
      JSON.stringify([base]),
      new Date(now).toISOString(),
    );
  assert.equal(
    (await getTrendingCatalog()).books[0].description,
    first.book.description,
  );
  await writeProfile(userId, {
    preferences: defaults,
    entries: [],
    customBooks: [base],
  });
  assert.equal(
    (await readProfile(userId)).customBooks?.[0].description,
    first.book.description,
  );
  assert.equal(calls.length, 1);

  const plain = await getBookDetails({ ...base, id: "openlibrary-OL12W" });
  assert.equal(plain.book.description, "A plain string synopsis.");
  const fallback = await getBookDetails({ ...base, id: "openlibrary-OL13W" });
  assert.equal(fallback.book.description, "Exact ISBN fallback synopsis.");
  assert.ok(fallback.book.subjects?.includes("friendship"));
  assert.equal(fallback.sources.length, 2);
  const google = await getBookDetails({ ...base, id: "google-volume1" });
  assert.equal(google.book.description, "A full Google volume synopsis.");
  const edition = await getBookDetails({ ...base, id: "google-volume2" });
  assert.equal(edition.book.description, "A plain string synopsis.");
  assert.ok(
    edition.sources.some((source) => source.url.endsWith("/works/OL12W")),
  );

  const missingBook = { ...base, id: "openlibrary-OL14W", isbn: "" };
  const missing = await getBookDetails(missingBook);
  assert.equal(missing.book.description, "");
  assert.deepEqual(missing.book.subjects, []);
  const beforeMissing = calls.length;
  await getBookDetails(missingBook);
  assert.equal(
    calls.length,
    beforeMissing,
    "Missing metadata must be cached too",
  );
  const mismatch = await getBookDetails({
    ...base,
    id: "openlibrary-OL15W",
    isbn: "",
  });
  assert.equal(mismatch.book.description, "");
  assert.equal(mismatch.stale, true);

  now += 8 * 24 * 3600000;
  down = true;
  const stale = await getBookDetails(base);
  assert.equal(stale.book.description, first.book.description);
  assert.deepEqual(stale.book.subjects, first.book.subjects);
  assert.equal(stale.fetchedAt, first.fetchedAt);
  assert.equal(stale.stale, true);
  assert.ok(stale.notice?.includes("could not be refreshed"));
  const beforeRetry = calls.length;
  await getBookDetails(base);
  assert.equal(
    calls.length,
    beforeRetry,
    "Outages must have a per-book retry cooldown",
  );
  now += 61000;
  down = false;
  const refreshed = await getBookDetails(base);
  assert.equal(refreshed.stale, false);
  assert.notEqual(refreshed.fetchedAt, first.fetchedAt);
  console.log(
    "Book detail checks passed: authenticated lazy lookup, full records, synopsis variants, general subjects, exact-ISBN fallbacks, persistent cache, list/shelf retention, missing metadata, and stale refresh recovery.",
  );
} finally {
  globalThis.fetch = originalFetch;
  Date.now = realNow;
  getDb().close();
  await rm(folder, { recursive: true, force: true });
}
