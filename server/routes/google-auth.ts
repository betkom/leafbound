import {
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { getDb } from "../../db";
import { googleConfiguration, googleIdentity } from "../auth/google";
import {
  allowAttempt,
  sessionCookie,
  signOut,
  validOrigin,
} from "../auth/session";

const lifetime = 10 * 60;
const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
function stateCookie(request: Request, state: string, age = lifetime) {
  const secure =
    new URL(process.env.APP_ORIGIN || request.url).protocol === "https:";
  return `leafbound_oauth=${state}; HttpOnly; SameSite=Lax; Path=/api/auth/google; Max-Age=${age}${secure ? "; Secure" : ""}`;
}
function redirect(request: Request, error?: string) {
  return new Response(null, {
    status: 303,
    headers: {
      Location: error ? "/?auth_error=" + error : "/",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "Set-Cookie": stateCookie(request, "", 0),
    },
  });
}

export async function start(request: Request) {
  if (!validOrigin(request))
    return Response.json({ error: "Invalid origin." }, { status: 403 });
  const config = googleConfiguration();
  if (!config)
    return Response.json(
      {
        error: "Google sign-in is not configured yet. Please try again later.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  const network =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "direct";
  if (!allowAttempt("google:" + digest(network), 40))
    return Response.json(
      {
        error:
          "Too many sign-in attempts. Please wait 15 minutes and try again.",
      },
      { status: 429 },
    );
  const state = randomBytes(32).toString("hex");
  const verifier = randomBytes(32).toString("base64url");
  const nonce = randomBytes(32).toString("hex");
  const db = getDb();
  db.prepare("DELETE FROM oauth_attempts WHERE expires_at<=?").run(Date.now());
  // Only the latest attempt in this browser should remain usable.
  const previous = request.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)leafbound_oauth=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (previous)
    db.prepare("DELETE FROM oauth_attempts WHERE state_hash=?").run(
      digest(previous),
    );
  db.prepare(
    "INSERT INTO oauth_attempts(state_hash,verifier,nonce,expires_at) VALUES(?,?,?,?)",
  ).run(digest(state), verifier, nonce, Date.now() + lifetime * 1000);
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return Response.json(
    { url: url.toString() },
    {
      headers: {
        "Set-Cookie": stateCookie(request, state),
        "Cache-Control": "no-store",
      },
    },
  );
}

export async function callback(request: Request) {
  const params = new URL(request.url).searchParams;
  const state = params.get("state") || "";
  const browserState = request.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)leafbound_oauth=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (
    !/^[a-f0-9]{64}$/.test(state) ||
    !browserState ||
    !timingSafeEqual(Buffer.from(state), Buffer.from(browserState))
  )
    return redirect(request, "invalid_state");
  const attempt = getDb()
    .prepare(
      "DELETE FROM oauth_attempts WHERE state_hash=? RETURNING verifier,nonce,expires_at",
    )
    .get(digest(state)) as
    { verifier: string; nonce: string; expires_at: number } | undefined;
  if (!attempt || attempt.expires_at <= Date.now())
    return redirect(request, "invalid_state");
  if (params.has("error"))
    return redirect(
      request,
      params.get("error") === "access_denied" ? "cancelled" : "failed",
    );
  const config = googleConfiguration();
  if (!config) return redirect(request, "unavailable");
  const code = params.get("code");
  if (!code || code.length > 4096) return redirect(request, "failed");
  try {
    const user = await googleIdentity(
      config,
      code,
      attempt.verifier,
      attempt.nonce,
    );
    const account = getDb()
      .prepare(
        "INSERT INTO accounts(id,google_sub,email,name,created_at) VALUES(?,?,?,?,?) ON CONFLICT(google_sub) DO UPDATE SET email=excluded.email,name=excluded.name RETURNING id",
      )
      .get(
        randomUUID(),
        user.sub,
        user.email,
        user.name,
        new Date().toISOString(),
      ) as { id: string };
    // Replace any previous app session when the reader chooses a Google account.
    signOut(request);
    const response = redirect(request);
    response.headers.append("Set-Cookie", sessionCookie(request, account.id));
    return response;
  } catch {
    return redirect(request, "failed");
  }
}
