import { readProfile } from "../../features/books/profile-server";
import { searchBooks } from "../../features/books/search-server";
import { getUser } from "../auth/session";
export async function GET(request: Request) {
  const user = getUser(request);
  if (!user)
    return Response.json({ error: "Please sign in." }, { status: 401 });
  const query = (new URL(request.url).searchParams.get("q") || "")
    .trim()
    .slice(0, 160);
  if (query.length < 2) return Response.json({ books: [] });
  const profile = await readProfile(user.userId);
  return Response.json(await searchBooks(query, profile.preferences.country), {
    headers: { "Cache-Control": "private, max-age=300" },
  });
}
