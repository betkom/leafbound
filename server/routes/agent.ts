import { z } from "zod";
import { getUser, validOrigin } from "../auth/session";
import { readProfile } from "../../features/books/profile-server";
import { modelConfiguration, getAdvice } from "../ai/companion";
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
  const parsed = z
    .object({
      message: z.string().trim().min(1).max(2000),
      history: z
        .array(
          z.object({
            role: z.enum(["user", "assistant"]),
            content: z.string().max(4000),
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
