import { getUser } from "../auth/session";
import { getTrendingCatalog } from "../../features/books/catalog-server";

export async function GET(request: Request) {
  if (!getUser(request))
    return Response.json({ error: "Please sign in." }, { status: 401 });
  return Response.json(await getTrendingCatalog(), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
