import { createRemoteJWKSet, jwtVerify } from "jose";
import { z as zod } from "zod";

const googleKeys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);

export function googleConfiguration() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret || !process.env.APP_ORIGIN) return null;
  try {
    const url = new URL(process.env.APP_ORIGIN);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (
      (url.protocol !== "https:" && !(local && url.protocol === "http:")) ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    )
      return null;
    return {
      clientId,
      clientSecret,
      redirectUri: url.origin + "/api/auth/google/callback",
    };
  } catch {
    return null;
  }
}

const identity = zod.object({
  sub: zod.string().min(1).max(255),
  email: zod
    .string()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
  email_verified: zod.literal(true),
  name: zod.string().trim().min(1).optional(),
});

export async function googleIdentity(
  config: NonNullable<ReturnType<typeof googleConfiguration>>,
  code: string,
  verifier: string,
  nonce: string,
) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10000),
    redirect: "error",
  });
  if (!response.ok) throw Error("Google token exchange failed.");
  const tokens = zod
    .object({ id_token: zod.string().max(20000) })
    .parse(await response.json());
  const { payload } = await jwtVerify(tokens.id_token, googleKeys, {
    algorithms: ["RS256"],
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: config.clientId,
    requiredClaims: ["sub", "iat", "exp", "nonce"],
    clockTolerance: 5,
  });
  if (
    payload.nonce !== nonce ||
    (payload.azp !== undefined && payload.azp !== config.clientId) ||
    (Array.isArray(payload.aud) &&
      payload.aud.length > 1 &&
      payload.azp !== config.clientId)
  )
    throw Error("Google identity does not match this sign-in request.");
  const user = identity.parse(payload);
  return {
    sub: user.sub,
    email: user.email,
    name: (user.name || user.email.split("@")[0]).slice(0, 60),
  };
}
