import { z as zod } from "zod";
import { readProfile } from "../../features/books/profile-server";
import { getAdvice, modelConfiguration } from "../ai/companion";
import { getUser, validOrigin } from "../auth/session";
export async function GET(request: Request) {
  if (!getUser(request))
    return Response.json({ error: "Please sign in." }, { status: 401 });
  const config = modelConfiguration();
  return Response.json(
    {
      aiAvailable: config.available,
      provider: config.provider,
      model: config.model,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(request: Request) {
  const user = getUser(request);
  if (!user)
    return Response.json({ error: "Please sign in." }, { status: 401 });
  if (!validOrigin(request))
    return Response.json({ error: "Invalid origin." }, { status: 403 });
  const parsed = zod
    .object({
      message: zod.string().trim().min(1).max(2000),
      history: zod
        .array(
          zod.object({
            role: zod.enum(["user", "assistant"]),
            content: zod.string().max(4000),
          }),
        )
        .max(8)
        .default([]),
    })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { error: "Ask a question of up to 2,000 characters." },
      { status: 400 },
    );
  return Response.json(
    await getAdvice(
      user.userId,
      await readProfile(user.userId),
      parsed.data.message,
      parsed.data.history,
    ),
    { headers: { "Cache-Control": "no-store" } },
  );
}
