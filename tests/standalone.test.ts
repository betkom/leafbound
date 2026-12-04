import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { getDb } from "../db";
import { handleApi } from "../server/router";
import {
  normalizeProfile,
  recommend,
  defaults,
} from "../features/books/recommendations";
import {
  matchesCategory,
  classifyCollections,
} from "../features/books/collections";
import { catalog } from "../features/books/catalog";
import { modelConfiguration, getAdvice } from "../server/ai/companion";
const folder = await mkdtemp(path.join(tmpdir(), "leafbound-tests-"));
process.env.DATABASE_PATH = path.join(folder, "test.db");
process.env.APP_ORIGIN = "http://localhost:3000";
process.env.AI_PROVIDER = "off";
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
  const account = {
    mode: "signup",
    name: "Test Reader",
    email: "reader@example.test",
    password: "synthetic-test-passphrase",
  };
  assert.equal(
    (
      await handleApi(
        request(
          "/api/auth",
          "POST",
          account,
          undefined,
          "https://other.example",
        ),
      )
    ).status,
    403,
  );
  const created = await handleApi(request("/api/auth", "POST", account));
  assert.equal(created.status, 201);
  const cookie = created.headers.get("set-cookie")!.split(";")[0];
  assert.ok(created.headers.get("set-cookie")!.includes("HttpOnly"));
  assert.ok(created.headers.get("set-cookie")!.includes("SameSite=Lax"));
  const profile = normalizeProfile({
    preferences: {
      ...defaults,
      formats: ["Paperback", "Audiobook"],
      genres: ["African fiction", "African authors"],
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
  assert.ok(stored.profile.preferences.genres.includes("African fiction"));
  const other = await handleApi(
    request("/api/auth", "POST", { ...account, email: "other@example.test" }),
  );
  assert.equal(other.status, 201);
  const otherCookie = other.headers.get("set-cookie")!.split(";")[0];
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
  assert.equal(
    (
      await handleApi(
        request("/api/auth", "POST", {
          ...account,
          mode: "login",
          password: "incorrect-test-passphrase",
        }),
      )
    ).status,
    401,
  );
  assert.equal(
    (
      await handleApi(
        request("/api/auth", "POST", { ...account, mode: "login" }),
      )
    ).status,
    200,
  );
  const advice = await handleApi(
    request(
      "/api/agent",
      "POST",
      { message: "Recommend an African author", history: [] },
      cookie,
    ),
  );
  assert.equal(advice.status, 200);
  const answer = (await advice.json()) as { books: string[]; mode: string };
  assert.equal(answer.mode, "personalized");
  assert.ok(
    answer.books.some((id) =>
      catalog
        .find((b) => b.id === id)
        ?.collections?.includes("African authors"),
    ),
  );
  assert.equal(
    (await handleApi(request("/api/logout", "POST", undefined, cookie))).status,
    200,
  );
  assert.equal(
    (await handleApi(request("/api/profile", "GET", undefined, cookie))).status,
    401,
  );
  assert.deepEqual(
    normalizeProfile({ preferences: { format: "Ebook" } }).preferences.formats,
    ["Ebook"],
  );
  assert.ok(
    recommend(profile)[0].book.collections?.includes("African fiction"),
  );
  const memoir = catalog.find((b) => b.id === "born-a-crime")!;
  assert.ok(matchesCategory(memoir, "African authors"));
  assert.ok(!matchesCategory(memoir, "African fiction"));
  assert.deepEqual(classifyCollections("Unknown Name", "Literary fiction"), []);
  assert.ok(
    classifyCollections("Chinua Achebe", "Literary fiction").includes(
      "African authors",
    ),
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
      choices: [
        { message: { content: "Try Homegoing for its family story." } },
      ],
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
    "Standalone checks passed: sign-up/login/logout, session protection, CSRF, account isolation, multiple formats, legacy import, African collections, and model configuration.",
  );
} finally {
  getDb().close();
  await rm(folder, { recursive: true, force: true });
}
