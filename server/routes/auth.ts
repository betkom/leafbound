import {
  randomBytes,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import { getDb } from "../../db";
import {
  getUser,
  sessionCookie,
  signOut,
  validOrigin,
  allowAttempt,
} from "../auth/session";
const scrypt = promisify(scryptCallback);
const schema = z.object({
  mode: z.enum(["login", "signup"]),
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((s) => s.toLowerCase()),
  password: z.string().min(12).max(128),
  name: z.string().trim().min(1).max(60).optional(),
});
export async function GET(request: Request) {
  const user = getUser(request);
  return Response.json({ user }, { headers: { "Cache-Control": "no-store" } });
}
export async function POST(request: Request) {
  if (!validOrigin(request))
    return Response.json({ error: "Invalid origin." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      {
        error:
          "Use a valid email and a password of 12–128 characters. Enter your name to create an account.",
      },
      { status: 400 },
    );
  const { email, password, mode, name } = parsed.data;
  const network =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "direct";
  const networkKey = createHash("sha256").update(network).digest("hex");
  if (!allowAttempt("email:" + email) || !allowAttempt("ip:" + networkKey, 40))
    return Response.json(
      { error: "Too many attempts. Please wait 15 minutes and try again." },
      { status: 429 },
    );
  const db = getDb();
  const account = db
    .prepare("SELECT id,password_hash FROM accounts WHERE email=?")
    .get(email) as { id: string; password_hash: string } | undefined;
  if (mode === "signup") {
    if (!name)
      return Response.json({ error: "Enter your name." }, { status: 400 });
    if (account)
      return Response.json(
        {
          error:
            "This email cannot be used to create an account. Try signing in.",
        },
        { status: 409 },
      );
    const salt = randomBytes(16).toString("hex");
    const hash = (await scrypt(password, salt, 64)) as Buffer;
    const userId = randomUUID();
    try {
      db.prepare(
        "INSERT INTO accounts(id,email,name,password_hash,created_at) VALUES(?,?,?,?,?)",
      ).run(
        userId,
        email,
        name,
        `${salt}:${hash.toString("hex")}`,
        new Date().toISOString(),
      );
    } catch {
      return Response.json(
        { error: "Could not create the account. Please try signing in." },
        { status: 409 },
      );
    }
    return Response.json(
      { ok: true },
      {
        status: 201,
        headers: {
          "Set-Cookie": sessionCookie(request, userId),
          "Cache-Control": "no-store",
        },
      },
    );
  }
  const [salt, stored] = account?.password_hash.split(":") || [
    "invalid-account-salt",
    "00".repeat(64),
  ];
  const actual = (await scrypt(password, salt, 64)) as Buffer;
  if (!account || !timingSafeEqual(actual, Buffer.from(stored, "hex")))
    return Response.json(
      { error: "Email or password is incorrect." },
      { status: 401 },
    );
  return Response.json(
    { ok: true },
    {
      headers: {
        "Set-Cookie": sessionCookie(request, account.id),
        "Cache-Control": "no-store",
      },
    },
  );
}
export async function logout(request: Request) {
  if (!validOrigin(request))
    return Response.json({ error: "Invalid origin." }, { status: 403 });
  return Response.json(
    { ok: true },
    {
      headers: { "Set-Cookie": signOut(request), "Cache-Control": "no-store" },
    },
  );
}
