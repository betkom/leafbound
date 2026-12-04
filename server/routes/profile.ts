import { z } from "zod";
import { getUser, validOrigin } from "../auth/session";
import { readProfile, writeProfile } from "../../features/books/profile-server";
import { bookSchema } from "../../features/books/book-schema";
const format = z.enum(["Paperback", "Ebook", "Audiobook"]);
const schema = z.object({
  customBooks: z.array(bookSchema).max(500).default([]),
  dismissedBookIds: z.array(z.string().min(1).max(100)).max(10000).default([]),
  preferences: z.object({
    genres: z.array(z.string().trim().min(1).max(100)).max(50),
    moods: z
      .array(
        z.enum([
          "hopeful",
          "reflective",
          "fast-paced",
          "cozy",
          "emotional",
          "lyrical",
          "science",
          "adventure",
        ]),
      )
      .max(8),
    formats: z
      .array(format)
      .min(1)
      .max(3)
      .refine((items) => new Set(items).size === items.length),
    country: z.enum(["CA", "US", "GB"]),
    avoid: z
      .array(
        z.enum(["dark", "emotional", "slow", "mythology", "psychological"]),
      )
      .max(5),
    aiConsent: z.boolean(),
  }),
  entries: z
    .array(
      z.object({
        bookId: z.string().max(100),
        status: z.enum(["saved", "reading", "finished"]),
        rating: z.number().int().min(0).max(5),
        format,
        note: z.string().max(1000),
        updatedAt: z.string().datetime(),
      }),
    )
    .max(500),
});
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
    const p = schema.safeParse(await request.json());
    if (
      !p.success ||
      new Set(p.data.entries.map((e) => e.bookId)).size !==
        p.data.entries.length ||
      p.data.entries.some(
        (e) => !p.data.customBooks.some((b) => b.id === e.bookId),
      )
    )
      return Response.json(
        { error: "Please check your shelf and preferences." },
        { status: 400 },
      );
    await writeProfile(user.userId, p.data);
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
