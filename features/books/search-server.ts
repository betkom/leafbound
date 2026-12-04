import { classifyCollections } from "./collections";
import { catalog, type Book } from "./catalog";
export async function searchBooks(
  query: string,
  country = "CA",
): Promise<{ books: Book[]; notice?: string }> {
  const local = catalog.filter((b) =>
    `${b.title} ${b.author} ${b.genre} ${(b.collections || []).join(" ")} ${b.tags.join(" ")}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  try {
    const key = process.env.GOOGLE_BOOKS_API_KEY;
    const url = new URL("https://www.googleapis.com/books/v1/volumes");
    url.search = new URLSearchParams({
      q: query,
      maxResults: "16",
      printType: "books",
      country,
      ...(key ? { key } : {}),
    }).toString();
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw Error("Unavailable");
    const data = (await response.json()) as {
      items?: {
        id: string;
        volumeInfo?: {
          title?: string;
          authors?: string[];
          categories?: string[];
          description?: string;
          pageCount?: number;
          publishedDate?: string;
          industryIdentifiers?: { type: string; identifier: string }[];
        };
      }[];
    };
    const books: Book[] = [];
    for (const item of data.items || []) {
      const v = item.volumeInfo;
      if (!v?.title) continue;
      const isbn =
        v.industryIdentifiers?.find((i) => i.type === "ISBN_13")?.identifier ||
        v.industryIdentifiers?.find((i) => i.type === "ISBN_10")?.identifier;
      if (!isbn || !/^\d{9}[\dX]$|^\d{13}$/.test(isbn)) continue;
      const categories = (v.categories || []).join(" ").toLowerCase();
      const genre = categories.includes("science fiction")
        ? "Science fiction"
        : categories.includes("fantasy")
          ? "Fantasy"
          : categories.includes("mystery") || categories.includes("detective")
            ? "Mystery"
            : categories.includes("romance")
              ? "Romance"
              : categories.includes("biography") ||
                  categories.includes("memoir")
                ? "Memoir"
                : categories.includes("fiction")
                  ? "Literary fiction"
                  : "Nonfiction";
      books.push({
        id: `google-${item.id}`,
        title: v.title.slice(0, 240),
        author: (v.authors || ["Unknown author"]).join(", ").slice(0, 240),
        isbn,
        genre,
        collections: classifyCollections(
          (v.authors || []).join(", "),
          genre,
          categories,
        ),
        tags: [],
        description: (
          v.description ||
          "Explore this book and add your own reading notes. Detailed themes have not been classified yet."
        )
          .replace(/<[^>]*>/g, "")
          .slice(0, 4000),
        pages: v.pageCount || 0,
        year: Number(v.publishedDate?.slice(0, 4)) || 0,
        color: "#657d66",
      });
    }
    const existing = new Set(local.map((b) => b.isbn));
    return { books: [...local, ...books.filter((b) => !existing.has(b.isbn))] };
  } catch {
    try {
      const url = new URL("https://openlibrary.org/search.json");
      url.search = new URLSearchParams({
        q: query,
        limit: "12",
        fields:
          "key,title,author_name,isbn,first_publish_year,subject,number_of_pages_median",
        lang: "en",
      }).toString();
      const response = await fetch(url, {
        headers: { "User-Agent": "Leafbound/1.0" },
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw Error("Unavailable");
      const data = (await response.json()) as {
        docs?: {
          key: string;
          title: string;
          author_name?: string[];
          isbn?: string[];
          first_publish_year?: number;
          subject?: string[];
          number_of_pages_median?: number;
        }[];
      };
      const books: Book[] = [];
      const seen = new Set(local.map((b) => b.isbn));
      for (const doc of data.docs || []) {
        const isbn =
          doc.isbn?.find((i) => /^\d{13}$/.test(i)) ||
          doc.isbn?.find((i) => /^\d{9}[\dX]$/.test(i));
        if (!isbn || seen.has(isbn)) continue;
        seen.add(isbn);
        const subjects = (doc.subject || []).join(" ").toLowerCase();
        const genre = subjects.includes("science fiction")
          ? "Science fiction"
          : subjects.includes("fantasy")
            ? "Fantasy"
            : subjects.includes("mystery") || subjects.includes("detective")
              ? "Mystery"
              : subjects.includes("romance")
                ? "Romance"
                : subjects.includes("biography") || subjects.includes("memoir")
                  ? "Memoir"
                  : subjects.includes("fiction")
                    ? "Literary fiction"
                    : "Nonfiction";
        books.push({
          id: "openlibrary-" + doc.key.split("/").pop(),
          title: doc.title.slice(0, 240),
          author: (doc.author_name || ["Unknown author"])
            .join(", ")
            .slice(0, 240),
          isbn,
          genre,
          collections: classifyCollections(
            (doc.author_name || []).join(", "),
            genre,
            subjects,
          ),
          tags: [],
          description:
            "Discovered through Open Library. Detailed themes and a synopsis are not available here yet. Add this book to your shelf and share what you thought.",
          pages: Math.min(
            100000,
            Math.max(0, Math.round(doc.number_of_pages_median || 0)),
          ),
          year: Math.min(3000, Math.max(0, doc.first_publish_year || 0)),
          color: "#657d66",
        });
      }
      return {
        books: [...local, ...books],
        notice: "Catalog results from Open Library.",
      };
    } catch {
      return {
        books: local,
        notice:
          "Live catalog search is unavailable right now. Showing matching books from the starter collection.",
      };
    }
  }
}
