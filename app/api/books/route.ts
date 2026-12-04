import { getChatGPTUser } from "../../chatgpt-auth";
import { searchBooks } from "../../../features/books/search-server";
export async function GET(request: Request) {
  if (!(await getChatGPTUser()))
    return Response.json({ error: "Please sign in." }, { status: 401 });
  const q = (new URL(request.url).searchParams.get("q") || "")
    .trim()
    .slice(0, 160);
  if (q.length < 2) return Response.json({ books: [] });
  return Response.json(await searchBooks(q), {
    headers: { "Cache-Control": "private, max-age=300" },
  });
}
