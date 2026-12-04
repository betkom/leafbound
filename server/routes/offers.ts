import { z } from "zod";
import { allBooks } from "../../features/books/recommendations";
import { findCatalogBook } from "../../features/books/catalog-server";
import { readProfile } from "../../features/books/profile-server";
import { getUser } from "../auth/session";
const offerSchema = z.object({
  retailer: z.string().min(1).max(80),
  format: z.enum(["Paperback", "Ebook", "Audiobook"]),
  amount: z.number().finite().nonnegative(),
  currency: z.enum(["CAD", "USD", "GBP"]),
  url: z
    .string()
    .url()
    .refine((s) => s.startsWith("https://")),
  shipping: z.number().finite().nonnegative().optional(),
});
export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user)
    return Response.json({ error: "Please sign in." }, { status: 401 });
  const url = new URL(request.url);
  const book =
    allBooks(await readProfile(user.userId)).find(
      (b) => b.id === url.searchParams.get("id"),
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
  const settings = process.env as {
    BOOK_OFFERS_URL?: string;
    BOOK_OFFERS_TOKEN?: string;
    GOOGLE_BOOKS_API_KEY?: string;
  };
  const offers: z.infer<typeof offerSchema>[] = [];
  const errors: string[] = [];
  const google = async () => {
    try {
      const target = new URL("https://www.googleapis.com/books/v1/volumes");
      target.search = new URLSearchParams({
        q: `isbn:${book.isbn}`,
        country,
        maxResults: "5",
        ...(settings.GOOGLE_BOOKS_API_KEY
          ? { key: settings.GOOGLE_BOOKS_API_KEY }
          : {}),
      }).toString();
      const res = await fetch(target, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw Error();
      const data = (await res.json()) as {
        items?: {
          saleInfo?: {
            isEbook?: boolean;
            retailPrice?: { amount: number; currencyCode: string };
            buyLink?: string;
            country?: string;
          };
        }[];
      };
      for (const item of data.items || []) {
        const sale = item.saleInfo;
        const parsed = offerSchema.safeParse({
          retailer: "Google Play Books",
          format: "Ebook",
          amount: sale?.retailPrice?.amount,
          currency: sale?.retailPrice?.currencyCode,
          url: sale?.buyLink?.replace(/^http:/, "https:"),
        });
        if (parsed.success && sale?.isEbook && sale.country === country)
          offers.push(parsed.data);
      }
    } catch {
      errors.push("Google Books prices are unavailable right now.");
    }
  };
  const provider = async () => {
    if (!settings.BOOK_OFFERS_URL) return;
    try {
      const target = new URL(settings.BOOK_OFFERS_URL);
      if (target.protocol !== "https:") throw Error();
      target.search = new URLSearchParams({
        isbn: book.isbn,
        country,
      }).toString();
      const response = await fetch(target, {
        headers: settings.BOOK_OFFERS_TOKEN
          ? { Authorization: `Bearer ${settings.BOOK_OFFERS_TOKEN}` }
          : {},
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw Error();
      const data = z
        .object({ offers: z.array(offerSchema).max(100) })
        .parse(await response.json());
      offers.push(...data.offers);
    } catch {
      errors.push("Some connected retailers could not be checked.");
    }
  };
  await Promise.all([google(), provider()]);
  const currency = { CA: "CAD", US: "USD", GB: "GBP" }[country];
  return Response.json(
    {
      offers: offers.filter((o) => o.currency === currency),
      currency,
      checkedAt: new Date().toISOString(),
      errors,
      retailerFeedConnected: !!settings.BOOK_OFFERS_URL,
    },
    { headers: { "Cache-Control": "private, max-age=120" } },
  );
}
