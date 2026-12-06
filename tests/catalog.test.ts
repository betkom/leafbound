import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { getDb } from "../db";
import {
  fromOpenLibrary,
  openLibraryDocument,
} from "../features/books/catalog-provider";
import {
  findCatalogBook,
  getTrendingCatalog,
} from "../features/books/catalog-server";
import { searchBooks } from "../features/books/search-server";
import { sessionCookie } from "../server/auth/session";
import { handleApi } from "../server/router";

const folder = await mkdtemp(path.join(tmpdir(), "leafbound-catalog-"));
process.env.DATABASE_PATH = path.join(folder, "catalog.db");
process.env.APP_ORIGIN = "http://localhost:3000";
const originalFetch = globalThis.fetch;
const realNow = Date.now;
let now = Date.parse("2026-12-04T23:58:00Z");
Date.now = () => now;
let calls = 0;
let mode: "ok" | "down" | "empty" | "malformed" = "ok";
let generation = 0;
const works = () => [
  { key: "invalid", title: "Rejected input" },
  ...Array.from({ length: 55 }, (ignoredValue, index) => ({
    key: `/works/OL${generation * 100 + index + 1}W`,
    title: `Live title ${generation}-${index + 1}`,
    author_name: [`Writer ${index}`],
    subject: [index ? "Science fiction" : "Nonfiction", "space exploration"],
    // Missing ISBN and author metadata must not remove a work from the popularity list.
    ...(index ? { isbn: ["9780593135204"], cover_i: index + 1 } : {}),
  })),
];
globalThis.fetch = (async (input) => {
  const url = new URL(String(input));
  if (url.pathname === "/trending/daily.json") {
    calls++;
    assert.equal(url.searchParams.get("limit"), "50");
    assert.ok(url.searchParams.get("fields")?.includes("subject"));
    if (mode === "down") return new Response(null, { status: 503 });
    if (mode === "empty") return Response.json({ works: [] });
    if (mode === "malformed") return Response.json({ books: "invalid" });
    return Response.json({ works: works() });
  }
  if (url.hostname === "www.googleapis.com")
    return new Response(null, { status: 503 });
  if (url.pathname === "/search.json")
    return mode === "down"
      ? new Response(null, { status: 503 })
      : Response.json({ docs: [works()[1], works()[1]] });
  throw Error("Unexpected provider request");
}) as typeof fetch;
const request = (cookie = "") =>
  new Request("http://localhost:3000/api/catalog", {
    headers: { Cookie: cookie },
  });
try {
  assert.equal((await handleApi(request())).status, 401);
  assert.equal(calls, 0);
  const id = randomUUID();
  getDb()
    .prepare(
      "INSERT INTO accounts(id,google_sub,email,name,created_at) VALUES(?,?,?,?,?)",
    )
    .run(
      id,
      id,
      "catalog@example.test",
      "Catalog Reader",
      new Date(now).toISOString(),
    );
  const cookie = sessionCookie(request(), id).split(";")[0];
  const [first, concurrent] = await Promise.all([
    getTrendingCatalog(),
    getTrendingCatalog(),
  ]);
  assert.equal(calls, 1, "Concurrent requests must share one provider fetch");
  assert.deepEqual(first, concurrent);
  assert.equal(first.books.length, 50);
  assert.equal(first.books[0].id, "openlibrary-OL1W");
  assert.equal(first.books[0].isbn, "");
  assert.equal(
    first.books[0].genre,
    "Nonfiction",
    "Nonfiction must not match the fiction substring",
  );
  assert.deepEqual(first.books[0].subjects, [
    "nonfiction",
    "space exploration",
  ]);
  assert.equal(first.books[1].coverId, 2);
  assert.equal(first.scope, "global");
  assert.equal(first.period, "daily");
  assert.equal(first.stale, false);
  assert.equal((await handleApi(request(cookie))).status, 200);
  assert.equal(calls, 1, "Fresh snapshots must avoid extra provider calls");
  assert.equal(findCatalogBook(first.books[0].id)?.title, first.books[0].title);

  // Crossing midnight refreshes even when the six-hour cache interval has not elapsed.
  generation = 1;
  now += 5 * 60000;
  const nextDay = await getTrendingCatalog();
  assert.equal(calls, 2);
  assert.equal(nextDay.books[0].id, "openlibrary-OL101W");
  assert.equal(
    findCatalogBook(first.books[0].id)?.title,
    first.books[0].title,
    "Old works remain available after the daily list changes",
  );

  now += 7 * 3600000;
  mode = "down";
  const stale = await getTrendingCatalog();
  assert.equal(stale.stale, true);
  assert.equal(stale.fetchedAt, nextDay.fetchedAt);
  assert.deepEqual(stale.books, nextDay.books);
  assert.ok(stale.notice?.includes("last saved list"));
  await getTrendingCatalog();
  assert.equal(calls, 3, "Outages must have a retry cooldown");
  now += 61000;
  mode = "empty";
  assert.deepEqual((await getTrendingCatalog()).books, nextDay.books);
  now += 61000;
  mode = "malformed";
  assert.deepEqual((await getTrendingCatalog()).books, nextDay.books);

  getDb().prepare("DELETE FROM catalog_snapshots").run();
  now += 61000;
  mode = "down";
  const unavailable = await getTrendingCatalog();
  assert.deepEqual(unavailable.books, []);
  assert.equal(unavailable.fetchedAt, null);
  assert.ok(unavailable.notice?.includes("unavailable"));

  mode = "ok";
  const search = await searchBooks("arbitrary title");
  assert.equal(
    search.books.length,
    1,
    "Provider results are deduplicated without requiring ISBNs",
  );
  assert.equal(
    search.books[0].collections,
    undefined,
    "No author-specific classification is injected",
  );
  assert.equal(findCatalogBook(search.books[0].id)?.id, search.books[0].id);
  mode = "down";
  assert.deepEqual(
    (await searchBooks("arbitrary title")).books,
    [],
    "Outages must not return a hardcoded starter collection",
  );
  const unknown = fromOpenLibrary(
    openLibraryDocument.parse({
      key: "/works/OL999W",
      title: "Unknown metadata",
    }),
  );
  assert.equal(unknown.genre, "Unclassified");
  assert.equal(unknown.author, "Unknown author");
  console.log(
    "Catalog checks passed: live top 50, provider validation, stable ordering, shared persistent cache, daily rollover, stale/empty outages, metadata retention, and general search.",
  );
} finally {
  globalThis.fetch = originalFetch;
  Date.now = realNow;
  getDb().close();
  await rm(folder, { recursive: true, force: true });
}
