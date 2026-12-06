import type { Book } from "./catalog";
import { matchesCategory } from "./collections";
import type { Profile } from "./profile";
import type { recommend } from "./recommendations";

type DiscoverySelection = {
  ready: boolean;
  view: string;
  library: Book[];
  profile: Profile;
  shelfTab: string;
  query: string;
  searchResults: Book[];
  recommended: ReturnType<typeof recommend>;
  genre: string;
};

export function selectVisibleBooks({
  ready,
  view,
  library,
  profile,
  shelfTab,
  query,
  searchResults,
  recommended,
  genre,
}: DiscoverySelection): Book[] {
  if (!ready) return [];
  const source =
    view === "My shelf"
      ? library.filter((book) =>
          profile.entries.some(
            (entry) =>
              entry.bookId === book.id &&
              (shelfTab === "All" || entry.status === shelfTab.toLowerCase()),
          ),
        )
      : query.trim().length >= 2
        ? [
            ...library.filter((book) =>
              `${book.title} ${book.author} ${book.genre}`
                .toLowerCase()
                .includes(query.toLowerCase()),
            ),
            ...searchResults.filter(
              (book) =>
                !library.some(
                  (candidateBook) =>
                    candidateBook.id === book.id ||
                    (book.isbn && candidateBook.isbn === book.isbn),
                ),
            ),
          ]
        : recommended.map((recommendation) => recommendation.book);
  return source.filter(
    (book) =>
      matchesCategory(book, genre) &&
      ((view === "Discover" &&
        searchResults.some((candidateBook) => candidateBook.id === book.id)) ||
        `${book.title} ${book.author} ${book.genre} ${(book.subjects || []).join(" ")} ${(book.collections || []).join(" ")} ${book.tags.join(" ")}`
          .toLowerCase()
          .includes(query.toLowerCase())),
  );
}
