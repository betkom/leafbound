import { exportJWK, generateKeyPair, SignJWT, type JWTPayload } from "jose";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { getDb } from "../db";
import { handleApi } from "../server/router";

const folder = await mkdtemp(path.join(tmpdir(), "leafbound-google-"));
process.env.DATABASE_PATH = path.join(folder, "auth.db");
process.env.APP_ORIGIN = "https://leafbound.example";
process.env.GOOGLE_CLIENT_ID = "leafbound-test.apps.googleusercontent.com";
process.env.GOOGLE_CLIENT_SECRET = "nonfunctional-test-client-secret";
const origin = process.env.APP_ORIGIN;
const key = await generateKeyPair("RS256", { extractable: true });
const wrongKey = await generateKeyPair("RS256");
const jwk = {
  ...(await exportJWK(key.publicKey)),
  kid: "test-key",
  alg: "RS256",
  use: "sig",
};
const tokens = new Map<string, string>();
const exchanges: URLSearchParams[] = [];
const originalFetch = globalThis.fetch;
globalThis.fetch = (async (
  input: string | URL | Request,
  init?: RequestInit,
) => {
  const url = String(input);
  if (url === "https://www.googleapis.com/oauth2/v3/certs")
    return Response.json({ keys: [jwk] });
  assert.equal(url, "https://oauth2.googleapis.com/token");
  assert.equal(init?.method, "POST");
  assert.equal(init?.redirect, "error");
  const body = new URLSearchParams(String(init?.body));
  exchanges.push(body);
  const code = body.get("code")!;
  if (code === "provider-down")
    return Response.json({ error: "invalid_grant" }, { status: 400 });
  if (code === "missing-token")
    return Response.json({ access_token: "unused-test-token" });
  assert.ok(tokens.has(code), "Unexpected token exchange");
  return Response.json({ id_token: tokens.get(code) });
}) as typeof fetch;
const request = (
  route: string,
  method = "GET",
  cookie = "",
  requestOrigin = origin,
) =>
  new Request(origin + route, {
    method,
    headers: { Cookie: cookie, Origin: requestOrigin },
  });
async function begin() {
  const response = await handleApi(request("/api/auth/google", "POST"));
  assert.equal(response.status, 200);
  const data = (await response.json()) as { url: string };
  assert.ok(!JSON.stringify(data).includes(process.env.GOOGLE_CLIENT_SECRET!));
  const url = new URL(data.url);
  assert.equal(
    url.origin + url.pathname,
    "https://accounts.google.com/o/oauth2/v2/auth",
  );
  assert.equal(url.searchParams.get("scope"), "openid email profile");
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.equal(
    url.searchParams.get("redirect_uri"),
    origin + "/api/auth/google/callback",
  );
  const rawCookie = response.headers.getSetCookie()[0];
  for (const attribute of [
    "HttpOnly",
    "SameSite=Lax",
    "Secure",
    "Max-Age=600",
    "Path=/api/auth/google",
  ])
    assert.ok(rawCookie.includes(attribute));
  const state = url.searchParams.get("state")!;
  const stored = getDb()
    .prepare("SELECT state_hash FROM oauth_attempts WHERE state_hash=?")
    .get(createHash("sha256").update(state).digest("hex")) as {
    state_hash: string;
  };
  assert.notEqual(stored.state_hash, state);
  return {
    cookie: rawCookie.split(";")[0],
    state,
    nonce: url.searchParams.get("nonce")!,
    challenge: url.searchParams.get("code_challenge")!,
  };
}
type Attempt = Awaited<ReturnType<typeof begin>>;
async function token(
  attempt: Attempt,
  claims: JWTPayload = {},
  wrongSignature = false,
) {
  return new SignJWT({
    sub: "google-reader",
    email: "reader@example.test",
    email_verified: true,
    name: "Google Reader",
    nonce: attempt.nonce,
    ...claims,
  })
    .setProtectedHeader({ alg: "RS256", kid: "test-key" })
    .setIssuer(String(claims.iss || "https://accounts.google.com"))
    .setAudience(claims.aud || process.env.GOOGLE_CLIENT_ID!)
    .setIssuedAt()
    .setExpirationTime(claims.exp ?? "5m")
    .sign(wrongSignature ? wrongKey.privateKey : key.privateKey);
}
function finish(attempt: Attempt, code: string, cookie = attempt.cookie) {
  return handleApi(
    request(
      "/api/auth/google/callback?" +
        new URLSearchParams({ state: attempt.state, code }),
      "GET",
      cookie,
    ),
  );
}
function expectError(response: Response, code: string) {
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("location"), "/?auth_error=" + code);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.getSetCookie().length, 1);
  assert.ok(response.headers.getSetCookie()[0].includes("Max-Age=0"));
}
try {
  assert.equal((await handleApi(request("/api/auth", "POST"))).status, 404);
  assert.equal((await handleApi(request("/api/auth/google"))).status, 404);
  assert.equal(
    (
      await handleApi(
        request("/api/auth/google", "POST", "", "https://attacker.example"),
      )
    ).status,
    403,
  );
  delete process.env.GOOGLE_CLIENT_SECRET;
  assert.equal(
    (await handleApi(request("/api/auth/google", "POST"))).status,
    503,
  );
  process.env.GOOGLE_CLIENT_SECRET = "nonfunctional-test-client-secret";
  process.env.APP_ORIGIN = "http://public.example";
  assert.equal(
    (
      await handleApi(
        request("/api/auth/google", "POST", "", "http://public.example"),
      )
    ).status,
    503,
  );
  process.env.APP_ORIGIN = origin;
  expectError(
    await handleApi(request("/api/auth/google/callback?code=unsolicited")),
    "invalid_state",
  );
  const attempt = await begin();
  expectError(await finish(attempt, "no-browser-cookie", ""), "invalid_state");
  expectError(
    await finish(attempt, "wrong-browser", "leafbound_oauth=" + "0".repeat(64)),
    "invalid_state",
  );
  assert.equal(exchanges.length, 0);
  tokens.set("first", await token(attempt));
  const signedIn = await finish(attempt, "first");
  assert.equal(signedIn.status, 303);
  assert.equal(signedIn.headers.get("location"), "/");
  const cookies = signedIn.headers.getSetCookie();
  assert.equal(cookies.length, 2);
  assert.ok(cookies[0].includes("leafbound_oauth=;"));
  const session = cookies[1].split(";")[0];
  for (const attribute of [
    "HttpOnly",
    "SameSite=Lax",
    "Secure",
    "Max-Age=2592000",
  ])
    assert.ok(cookies[1].includes(attribute));
  const exchange = exchanges[0];
  assert.equal(exchange.get("client_id"), process.env.GOOGLE_CLIENT_ID);
  assert.equal(exchange.get("client_secret"), process.env.GOOGLE_CLIENT_SECRET);
  assert.equal(
    exchange.get("redirect_uri"),
    origin + "/api/auth/google/callback",
  );
  assert.equal(exchange.get("grant_type"), "authorization_code");
  assert.equal(
    createHash("sha256")
      .update(exchange.get("code_verifier")!)
      .digest("base64url"),
    attempt.challenge,
  );
  const current = await (
    await handleApi(request("/api/auth", "GET", session))
  ).json();
  assert.equal(current.user.name, "Google Reader");
  assert.equal(
    (await handleApi(request("/api/profile", "GET", session))).status,
    200,
  );
  expectError(await finish(attempt, "first"), "invalid_state");
  assert.equal(exchanges.length, 1);
  const cancelled = await begin();
  expectError(
    await handleApi(
      request(
        "/api/auth/google/callback?" +
          new URLSearchParams({
            state: cancelled.state,
            error: "access_denied",
          }),
        "GET",
        cancelled.cookie,
      ),
    ),
    "cancelled",
  );
  expectError(await finish(cancelled, "cancelled-replay"), "invalid_state");
  const expired = await begin();
  getDb().prepare("UPDATE oauth_attempts SET expires_at=0").run();
  expectError(await finish(expired, "expired"), "invalid_state");
  assert.equal(exchanges.length, 1);
  const obsolete = await begin();
  const replacement = await handleApi(
    request("/api/auth/google", "POST", obsolete.cookie),
  );
  assert.equal(replacement.status, 200);
  expectError(await finish(obsolete, "obsolete"), "invalid_state");
  for (const [label, claims, badSignature] of [
    ["nonce", { nonce: "wrong" }],
    ["audience", { aud: "another-client" }],
    ["issuer", { iss: "https://attacker.example" }],
    ["expiry", { exp: 1 }],
    ["email", { email: "invalid-email" }],
    ["unverified", { email_verified: false }],
    ["missing-subject", { sub: "" }],
    ["authorized-party", { azp: "another-client" }],
    [
      "multiple-audiences",
      { aud: [process.env.GOOGLE_CLIENT_ID!, "another-client"] },
    ],
    ["signature", {}, true],
  ] as [string, JWTPayload, boolean?][]) {
    const invalid = await begin();
    tokens.set(label, await token(invalid, claims, badSignature));
    expectError(await finish(invalid, label), "failed");
  }
  for (const code of ["provider-down", "missing-token", "malformed-token"]) {
    const invalid = await begin();
    tokens.set(code, "malformed");
    expectError(await finish(invalid, code), "failed");
  }
  assert.equal(
    (
      getDb().prepare("SELECT COUNT(*) AS count FROM accounts").get() as {
        count: number;
      }
    ).count,
    1,
  );
  const returning = await begin();
  tokens.set(
    "returning",
    await token(returning, { email: "changed@example.test", name: "New Name" }),
  );
  const returned = await finish(
    returning,
    "returning",
    returning.cookie + "; " + session,
  );
  const nextSession = returned.headers.getSetCookie()[1].split(";")[0];
  const updated = await (
    await handleApi(request("/api/auth", "GET", nextSession))
  ).json();
  assert.equal(updated.user.userId, current.user.userId);
  assert.equal(updated.user.email, "changed@example.test");
  assert.equal(
    (await handleApi(request("/api/profile", "GET", session))).status,
    401,
  );
  const other = await begin();
  tokens.set(
    "other",
    await token(other, {
      sub: "different-google-account",
      email: "changed@example.test",
    }),
  );
  const otherSession = (await finish(other, "other")).headers
    .getSetCookie()[1]
    .split(";")[0];
  const otherUser = await (
    await handleApi(request("/api/auth", "GET", otherSession))
  ).json();
  assert.notEqual(otherUser.user.userId, current.user.userId);
  assert.equal(
    (
      await handleApi(
        request("/api/logout", "POST", nextSession, "https://attacker.example"),
      )
    ).status,
    403,
  );
  assert.equal(
    (await handleApi(request("/api/logout", "POST", nextSession))).status,
    200,
  );
  assert.equal(
    (await handleApi(request("/api/profile", "GET", nextSession))).status,
    401,
  );
  getDb().prepare("UPDATE sessions SET expires_at=0").run();
  assert.equal(
    (await handleApi(request("/api/profile", "GET", otherSession))).status,
    401,
  );
  const columns = getDb().prepare("PRAGMA table_info(accounts)").all() as {
    name: string;
  }[];
  assert.ok(!columns.some((column) => column.name === "password_hash"));
  getDb().prepare("UPDATE login_attempts SET count=40").run();
  assert.equal(
    (await handleApi(request("/api/auth/google", "POST"))).status,
    429,
  );
  console.log(
    "Google auth checks passed: PKCE, state/nonce, signed token validation, cancellation, expiry/replay, Google identity isolation, sessions, logout, and throttling.",
  );
} finally {
  globalThis.fetch = originalFetch;
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_SECRET;
  getDb().close();
  await rm(folder, { recursive: true, force: true });
}
