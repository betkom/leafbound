import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { getDb } from "../db";
import { getTrendingCatalog } from "../features/books/catalog-server";
import { matchesCategory } from "../features/books/collections";
import {
  defaults,
  normalizeProfile,
  recommend,
} from "../features/books/recommendations";
import { getAdvice, modelConfiguration } from "../server/ai/companion";
import { sessionCookie } from "../server/auth/session";
import { handleApi } from "../server/router";
import { trendingWorks } from "./fixtures/catalog";
const folder = await mkdtemp(path.join(tmpdir(), "leafbound-tests-"));
process.env.DATABASE_PATH = path.join(folder, "test.db");
process.env.APP_ORIGIN = "http://localhost:3000";
process.env.AI_PROVIDER = "off";
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input, init) => {
  if (String(input).startsWith("https://openlibrary.org/trending/daily.json"))
    return Response.json({ works: trendingWorks });
  throw Error("Unexpected external request in standalone tests");
}) as typeof fetch;
const request = (
  route: string,
  method = "GET",
  body?: unknown,
  cookie?: string,
  origin = "http://localhost:3000",
) =>
  new Request("http://localhost:3000" + route, {
    method,
    headers: {
      Origin: origin,
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
try {
  assert.equal((await handleApi(request("/api/profile"))).status, 401);
  function accountCookie(email: string) {
    const id = randomUUID();
    getDb()
      .prepare(
        "INSERT INTO accounts(id,google_sub,email,name,created_at) VALUES(?,?,?,?,?)",
      )
      .run(id, id, email, "Test Reader", new Date().toISOString());
    return sessionCookie(request("/api/auth"), id).split(";")[0];
  }
  const cookie = accountCookie("reader@example.test");
  const catalog = (await getTrendingCatalog()).books;
  const profile = normalizeProfile({
    preferences: {
      ...defaults,
      formats: ["Paperback", "Audiobook"],
      genres: ["Fantasy", "greek mythology"],
    },
  });
  assert.equal(
    (await handleApi(request("/api/profile", "PUT", profile, cookie))).status,
    200,
  );
  const stored = (await (
    await handleApi(request("/api/profile", "GET", undefined, cookie))
  ).json()) as { profile: typeof profile };
  assert.deepEqual(stored.profile.preferences.formats, [
    "Paperback",
    "Audiobook",
  ]);
  assert.ok(stored.profile.preferences.genres.includes("Fantasy"));
  const otherCookie = accountCookie("other@example.test");
  assert.equal(
    (
      await handleApi(
        request(
          "/api/profile",
          "PUT",
          profile,
          cookie,
          "https://other.example",
        ),
      )
    ).status,
    403,
  );
  const isolated = (await (
    await handleApi(request("/api/profile", "GET", undefined, otherCookie))
  ).json()) as { profile: typeof profile };
  assert.deepEqual(isolated.profile.preferences.formats, ["Paperback"]);
  assert.equal(
    (
      await handleApi(
        request(
          "/api/profile",
          "PUT",
          { ...profile, preferences: { ...profile.preferences, formats: [] } },
          cookie,
        ),
      )
    ).status,
    400,
  );
  const advice = await handleApi(
    request(
      "/api/agent",
      "POST",
      { message: "Recommend fantasy", history: [] },
      cookie,
    ),
  );
  assert.equal(advice.status, 200);
  const answer = (await advice.json()) as { books: string[]; mode: string };
  assert.equal(answer.mode, "personalized");
  assert.ok(
    answer.books.some(
      (id) => catalog.find((book) => book.id === id)?.genre === "Fantasy",
    ),
  );
  const dismissedBook = recommend(profile, "", catalog)[0].book;
  const dismissedProfile = { ...profile, dismissedBookIds: [dismissedBook.id] };
  const dismissed = await handleApi(
    request("/api/profile", "PUT", dismissedProfile, cookie),
  );
  assert.equal(dismissed.status, 200);
  const dismissalResult = await dismissed.json();
  assert.deepEqual(dismissalResult.profile.dismissedBookIds, [
    dismissedBook.id,
  ]);
  assert.deepEqual(dismissalResult.profile.entries, []);
  assert.equal(dismissed.headers.get("cache-control"), "private, no-store");
  const reloaded = await (
    await handleApi(request("/api/profile", "GET", undefined, cookie))
  ).json();
  assert.deepEqual(reloaded.profile.dismissedBookIds, [dismissedBook.id]);
  assert.notEqual(
    recommend(reloaded.profile, "", catalog)[0].book.id,
    dismissedBook.id,
  );
  // An older tab or imported profile must not restore a dismissed recommendation.
  const staleWrite = await handleApi(
    request("/api/profile", "PUT", profile, cookie),
  );
  assert.equal(staleWrite.status, 200);
  assert.deepEqual((await staleWrite.json()).profile.dismissedBookIds, [
    dismissedBook.id,
  ]);
  const clearedWrite = await handleApi(
    request(
      "/api/profile",
      "PUT",
      { ...profile, dismissedBookIds: [] },
      cookie,
    ),
  );
  assert.deepEqual((await clearedWrite.json()).profile.dismissedBookIds, [
    dismissedBook.id,
  ]);
  const otherProfile = await (
    await handleApi(request("/api/profile", "GET", undefined, otherCookie))
  ).json();
  assert.deepEqual(otherProfile.profile.dismissedBookIds, []);
  for (const invalid of ["not-an-array", [""], ["x".repeat(101)], [1]]) {
    assert.equal(
      (
        await handleApi(
          request(
            "/api/profile",
            "PUT",
            { ...profile, dismissedBookIds: invalid },
            cookie,
          ),
        )
      ).status,
      400,
    );
  }
  assert.equal(
    (
      await handleApi(
        request("/api/profile", "PUT", dismissedProfile, undefined),
      )
    ).status,
    401,
  );
  assert.equal(
    (
      await handleApi(
        request(
          "/api/profile",
          "PUT",
          dismissedProfile,
          cookie,
          "https://other.example",
        ),
      )
    ).status,
    403,
  );
  const nextAdvice = await handleApi(
    request(
      "/api/agent",
      "POST",
      { message: "Recommend " + dismissedBook.title, history: [] },
      cookie,
    ),
  );
  const nextAnswer = await nextAdvice.json();
  assert.ok(nextAnswer.books.length > 0);
  assert.ok(!nextAnswer.books.includes(dismissedBook.id));
  assert.equal(
    (await handleApi(request("/api/logout", "POST", undefined, cookie))).status,
    200,
  );
  assert.equal(
    (await handleApi(request("/api/profile", "GET", undefined, cookie))).status,
    401,
  );
  assert.deepEqual(normalizeProfile({}), {
    preferences: defaults,
    entries: [],
    customBooks: [],
    dismissedBookIds: [],
  });
  assert.equal(recommend(profile, "", catalog)[0].book.genre, "Fantasy");
  assert.ok(
    matchesCategory(
      catalog.find((book) => book.genre === "Fantasy")!,
      "greek mythology",
    ),
  );
  const savedBook = catalog[0];
  const savedProfile = {
    ...profile,
    customBooks: [savedBook],
    entries: [
      {
        bookId: savedBook.id,
        status: "saved",
        rating: 0,
        format: "Paperback",
        note: "",
        updatedAt: new Date().toISOString(),
      },
    ],
  };
  assert.equal(
    (await handleApi(request("/api/profile", "PUT", savedProfile, otherCookie)))
      .status,
    200,
  );
  const restored = await (
    await handleApi(request("/api/profile", "GET", undefined, otherCookie))
  ).json();
  assert.equal(restored.profile.customBooks[0].id, savedBook.id);
  assert.deepEqual(
    restored.profile.customBooks[0].subjects,
    savedBook.subjects,
  );
  assert.ok(
    !recommend(restored.profile, "", catalog).some(
      (pick) => pick.book.id === savedBook.id,
    ),
  );
  assert.equal(
    (
      await handleApi(
        request(
          "/api/profile",
          "PUT",
          { ...savedProfile, customBooks: [] },
          otherCookie,
        ),
      )
    ).status,
    400,
  );
  process.env.AI_PROVIDER = "ollama";
  process.env.AI_BASE_URL = "http://127.0.0.1:11434/v1";
  assert.ok(modelConfiguration().available);
  process.env.AI_BASE_URL = "http://external.example/v1";
  assert.equal(modelConfiguration().available, false);
  const userRow = getDb()
    .prepare("SELECT id FROM accounts WHERE email=?")
    .get("other@example.test") as { id: string };
  process.env.AI_PROVIDER = "compatible";
  process.env.AI_BASE_URL = "https://model.example/v1";
  process.env.AI_MODEL = "test-model";
  process.env.AI_API_KEY = "nonfunctional-test-placeholder";
  const originalFetch = globalThis.fetch;
  let calls = 0;
  let sent: any;
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    calls++;
    sent = JSON.parse(init?.body as string);
    return Response.json({
      choices: [{ message: { content: "Try Circe for its mythology." } }],
    });
  }) as typeof fetch;
  try {
    const enabled = {
      ...profile,
      preferences: { ...profile.preferences, aiConsent: true },
    };
    const first = await getAdvice(userRow.id, enabled, "Something hopeful", []);
    assert.equal(first.mode, "ai");
    assert.equal(calls, 1);
    assert.equal(sent.max_tokens, 450);
    const cached = await getAdvice(
      userRow.id,
      enabled,
      "Something hopeful",
      [],
    );
    assert.ok(cached.cached);
    assert.equal(calls, 1);
    getDb()
      .prepare("UPDATE agent_usage SET count=20 WHERE user_id=?")
      .run(userRow.id);
    const limited = await getAdvice(
      userRow.id,
      enabled,
      "Another story please",
      [],
    );
    assert.equal(limited.mode, "personalized");
    assert.ok(limited.notice?.includes("20 AI questions"));
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.AI_API_KEY;
  }
  console.log(
    "Standalone checks passed: logout, session protection, CSRF, account isolation, multiple formats, profile defaults, dynamic book snapshots, general subjects, and model configuration.",
  );
} finally {
  globalThis.fetch = realFetch;
  getDb().close();
  await rm(folder, { recursive: true, force: true });
}
