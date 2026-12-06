import { createHash, randomBytes } from "node:crypto";
import { getDb } from "../../db";
export type User = { userId: string; name: string; email: string };
const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export function getUser(request: Request): User | null {
  const token = request.headers
    .get("cookie")
    ?.split(";")
    .map((subject) => subject.trim())
    .find((cookiePart) => cookiePart.startsWith("leafbound_session="))
    ?.slice("leafbound_session=".length);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const row = getDb()
    .prepare(
      "SELECT a.id,a.name,a.email FROM sessions s JOIN accounts a ON a.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?",
    )
    .get(digest(token), Date.now()) as
    { id: string; name: string; email: string } | undefined;
  return row ? { userId: row.id, name: row.name, email: row.email } : null;
}
export function sessionCookie(request: Request, userId: string) {
  const token = randomBytes(32).toString("hex");
  getDb().prepare("DELETE FROM sessions WHERE expires_at<=?").run(Date.now());
  getDb()
    .prepare(
      "INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)",
    )
    .run(digest(token), userId, Date.now() + 30 * 86400000);
  return cookie(request, token, 30 * 86400);
}
export function signOut(request: Request) {
  const token = request.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)leafbound_session=([a-f0-9]{64})/)?.[1];
  if (token)
    getDb()
      .prepare("DELETE FROM sessions WHERE token_hash=?")
      .run(digest(token));
  return cookie(request, "", 0);
}
function cookie(request: Request, value: string, age: number) {
  return `leafbound_session=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${age}${new URL(process.env.APP_ORIGIN || request.url).protocol === "https:" ? "; Secure" : ""}`;
}
export function validOrigin(request: Request) {
  return (
    request.headers.get("origin") ===
    new URL(process.env.APP_ORIGIN || request.url).origin
  );
}
export function allowAttempt(key: string, limit = 10, window = 15 * 60000) {
  const now = Date.now(),
    db = getDb();
  db.prepare("DELETE FROM login_attempts WHERE reset_at<=?").run(now);
  db.prepare(
    "INSERT INTO login_attempts(key,count,reset_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1",
  ).run(key, now + window);
  const attempt = db
    .prepare("SELECT count FROM login_attempts WHERE key=?")
    .get(key) as { count: number };
  return attempt.count <= limit;
}
