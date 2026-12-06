import { exportJWK, generateKeyPair, SignJWT } from "jose";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
const directory = await mkdtemp(path.join(tmpdir(), "leafbound-http-"));
const key = await generateKeyPair("RS256", { extractable: true });
const jwkFile = path.join(directory, "google-keys.json");
const tokenFile = path.join(directory, "google-token.txt");
await writeFile(
  jwkFile,
  JSON.stringify({
    keys: [
      {
        ...(await exportJWK(key.publicKey)),
        kid: "http-test-key",
        alg: "RS256",
        use: "sig",
      },
    ],
  }),
);
// Mock only Google's server calls; exercise the real Node HTTP/cookie adapter.
const preload = path.join(directory, "google-fetch.mjs");
await writeFile(
  preload,
  `
import { readFile } from "node:fs/promises";
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  if (String(input) === "https://www.googleapis.com/oauth2/v3/certs")
    return Response.json(JSON.parse(await readFile(${JSON.stringify(jwkFile)}, "utf8")));
  if (String(input) === "https://oauth2.googleapis.com/token")
    return Response.json({ id_token: await readFile(${JSON.stringify(tokenFile)}, "utf8") });
  return originalFetch(input, init);
};
`,
);
await mkdir(path.join(directory, "dist/client/assets"), { recursive: true });
await writeFile(
  path.join(directory, "dist/client/index.html"),
  "<!doctype html><html><body>Leafbound test page</body></html>",
);
await writeFile(
  path.join(directory, "dist/client/assets/test.css"),
  "body { color: green; }",
);
await writeFile(
  path.join(directory, "dist/client/assets/test.js"),
  'console.log("test asset");',
);
for (const [file, content] of [
  ["test.ttf", "font fixture"],
  ["test.png", "image fixture"],
]) {
  await writeFile(path.join(directory, "dist/client/assets", file), content);
}
const processHandle = spawn(
  process.execPath,
  ["--import", preload, path.resolve(".runtime/tests/http-server.mjs")],
  {
    cwd: directory,
    env: {
      PORT: "0",
      HOST: "127.0.0.1",
      APP_ORIGIN: "http://localhost:3000",
      GOOGLE_CLIENT_ID: "http-test.apps.googleusercontent.com",
      GOOGLE_CLIENT_SECRET: "nonfunctional-http-test-secret",
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
try {
  const port = await new Promise<string>((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(Error("HTTP test server did not start")),
      10000,
    );
    processHandle.on("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    processHandle.stdout.on("data", (chunk) => {
      const match = String(chunk).match(/Leafbound listening on port (\d+)/);
      if (match) {
        clearTimeout(timeout);
        resolve(match[1]);
      }
    });
    processHandle.on("exit", (code) => {
      clearTimeout(timeout);
      reject(Error("HTTP test server exited: " + code));
    });
  });
  const origin = "http://127.0.0.1:" + port;
  for (const route of ["/", "/?refresh=1", "/index.html", "/my-shelf"]) {
    const response = await fetch(origin + route);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") || "", /^text\/html\b/);
    assert.equal(response.headers.get("content-disposition"), null);
    const directives = new Map(
      (response.headers.get("content-security-policy") || "")
        .split(";")
        .map((directive) => {
          const [name, ...sources] = directive.trim().split(/\s+/);
          return [name, sources];
        }),
    );
    const imageSources = directives.get("img-src") || [];
    for (const host of [
      "https://covers.openlibrary.org",
      "https://archive.org",
      "https://*.archive.org",
    ])
      assert.ok(
        imageSources.includes(host),
        `Cover redirect host ${host} must be allowed`,
      );
    assert.ok(!imageSources.includes("*") && !imageSources.includes("https:"));
    assert.deepEqual(directives.get("script-src"), ["'self'"]);
    assert.deepEqual(directives.get("connect-src"), ["'self'"]);
    assert.match(await response.text(), /<!doctype html>/);
  }
  const stylesheet = await fetch(origin + "/assets/test.css");
  assert.match(stylesheet.headers.get("content-type") || "", /^text\/css\b/);
  const script = await fetch(origin + "/assets/test.js");
  assert.match(script.headers.get("content-type") || "", /^text\/javascript\b/);
  for (const [file, type] of [
    ["test.ttf", "font/ttf"],
    ["test.png", "image/png"],
  ]) {
    const asset = await fetch(origin + "/assets/" + file);
    assert.equal(asset.headers.get("content-type"), type);
  }
  const health = await fetch(origin + "/api/health");
  assert.match(
    health.headers.get("content-type") || "",
    /^application\/json\b/,
  );
  const start = await fetch(origin + "/api/auth/google", {
    method: "POST",
    headers: { Origin: "http://localhost:3000" },
  });
  assert.equal(start.status, 200);
  const authorization = new URL(((await start.json()) as { url: string }).url);
  const stateCookie = start.headers.getSetCookie()[0].split(";")[0];
  await writeFile(
    tokenFile,
    await new SignJWT({
      sub: "http-google-reader",
      email: "http-reader@example.test",
      email_verified: true,
      name: "HTTP Reader",
      nonce: authorization.searchParams.get("nonce"),
    })
      .setProtectedHeader({ alg: "RS256", kid: "http-test-key" })
      .setIssuer("https://accounts.google.com")
      .setAudience("http-test.apps.googleusercontent.com")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(key.privateKey),
  );
  const callback = await fetch(
    origin +
      "/api/auth/google/callback?" +
      new URLSearchParams({
        state: authorization.searchParams.get("state")!,
        code: "http-test-code",
      }),
    { headers: { Cookie: stateCookie }, redirect: "manual" },
  );
  assert.equal(callback.status, 303);
  assert.equal(callback.headers.get("referrer-policy"), "no-referrer");
  const cookies = callback.headers.getSetCookie();
  assert.equal(
    cookies.length,
    2,
    "OAuth cleanup and app session must be separate Set-Cookie headers",
  );
  assert.match(cookies[0], /^leafbound_oauth=;.*Max-Age=0/);
  assert.match(cookies[1], /^leafbound_session=[a-f0-9]{64};/);
  const account = await fetch(origin + "/api/auth", {
    headers: { Cookie: cookies[1].split(";")[0] },
  });
  assert.equal((await account.json()).user.name, "HTTP Reader");
  console.log(
    "HTTP regression checks passed: HTML/routes/assets/API media types and Google callback with separate OAuth/session cookies.",
  );
} finally {
  if (processHandle.exitCode === null) {
    const exited = once(processHandle, "exit");
    processHandle.kill("SIGTERM");
    await exited;
  }
  await rm(directory, { recursive: true, force: true });
}
