import { getUser, signOut, validOrigin } from "../auth/session";

export async function GET(request: Request) {
  return Response.json(
    { user: getUser(request) },
    { headers: { "Cache-Control": "no-store" } },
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
