import { getBookDetails } from "../../features/books/book-details-server";
import { findCatalogBook } from "../../features/books/catalog-server";
import { readProfile } from "../../features/books/profile-server";
import { getUser } from "../auth/session";

export async function GET(request: Request) {
  const user = getUser(request);
  if (!user)
    return Response.json({ error: "Please sign in." }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id") || "";
  if (
    !/^(?:openlibrary-OL\d+W|google-[a-zA-Z0-9_-]+)$/.test(id) ||
    id.length > 100
  )
    return Response.json({ error: "Invalid book ID." }, { status: 400 });
  const book =
    findCatalogBook(id) ||
    (await readProfile(user.userId)).customBooks?.find(
      (candidateBook) => candidateBook.id === id,
    );
  if (!book)
    return Response.json({ error: "Book not found." }, { status: 404 });
  return Response.json(await getBookDetails(book), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
