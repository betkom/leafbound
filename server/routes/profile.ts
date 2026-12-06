import { profileSchema } from "../../features/books/profile-schema";
import { readProfile, writeProfile } from "../../features/books/profile-server";
import { getUser, validOrigin } from "../auth/session";
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user)
    return Response.json({ error: "Please sign in." }, { status: 401 });
  try {
    return Response.json(
      { profile: await readProfile(user.userId) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return Response.json(
      { error: "Your shelf could not be loaded. Please try again." },
      { status: 503 },
    );
  }
}
export async function PUT(request: Request) {
  const user = await getUser(request);
  if (!user)
    return Response.json({ error: "Please sign in." }, { status: 401 });
  if (!validOrigin(request))
    return Response.json({ error: "Invalid origin." }, { status: 403 });
  try {
    const parsedProfile = profileSchema.safeParse(await request.json());
    if (
      !parsedProfile.success ||
      new Set(parsedProfile.data.entries.map((entry) => entry.bookId)).size !==
        parsedProfile.data.entries.length ||
      parsedProfile.data.entries.some(
        (entry) =>
          !parsedProfile.data.customBooks.some(
            (book) => book.id === entry.bookId,
          ),
      )
    )
      return Response.json(
        { error: "Please check your shelf and preferences." },
        { status: 400 },
      );
    await writeProfile(user.userId, parsedProfile.data);
    return Response.json(
      { ok: true, profile: await readProfile(user.userId) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return Response.json(
      { error: "Your changes could not be saved. Please try again." },
      { status: 503 },
    );
  }
}
