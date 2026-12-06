import { getBookOffers } from "../../features/books/book-offers-server";
import { findCatalogBook } from "../../features/books/catalog-server";
import { readProfile } from "../../features/books/profile-server";
import { allBooks } from "../../features/books/recommendations";
import { getUser } from "../auth/session";
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user)
    return Response.json({ error: "Please sign in." }, { status: 401 });
  const url = new URL(request.url);
  const book =
    allBooks(await readProfile(user.userId)).find(
      (candidateBook) => candidateBook.id === url.searchParams.get("id"),
    ) || findCatalogBook(url.searchParams.get("id") || "");
  if (!book)
    return Response.json({
      offers: [],
      currency: "CAD",
      errors: ["Save this book to your shelf to look up its prices."],
      retailerFeedConnected: false,
      checkedAt: new Date().toISOString(),
    });
  const country = url.searchParams.get("country") || "CA";
  if (!book || !["CA", "US", "GB"].includes(country))
    return Response.json(
      { error: "Invalid book or country." },
      { status: 400 },
    );
  if (!book.isbn)
    return Response.json({
      offers: [],
      currency: { CA: "CAD", US: "USD", GB: "GBP" }[country],
      errors: [
        "This title has no ISBN for price lookup. Use the retailer links to search by title.",
      ],
      retailerFeedConnected: false,
      checkedAt: new Date().toISOString(),
    });
  return Response.json(await getBookOffers(book, country), {
    headers: { "Cache-Control": "private, max-age=120" },
  });
}
