import {
  allBooks,
  assess,
  type Profile,
} from "../../features/books/recommendations";

export function buildAdviceContext(
  profile: Profile,
  library: ReturnType<typeof allBooks>,
  picks: ReturnType<typeof assess>[],
) {
  const compact = (book: ReturnType<typeof allBooks>[number] | undefined) =>
    book
      ? {
          title: book.title,
          author: book.author,
          genre: book.genre,
          collections: book.collections,
          subjects: book.subjects,
          tags: book.tags,
          description: book.description.slice(0, 600),
        }
      : null;
  return {
    preferences: profile.preferences,
    ratings: [...profile.entries]
      .sort((leftEntry, rightEntry) =>
        rightEntry.updatedAt.localeCompare(leftEntry.updatedAt),
      )
      .filter((entry) => entry.rating || entry.note)
      .slice(0, 12)
      .map((entry) => ({
        book: compact(library.find((book) => book.id === entry.bookId)),
        rating: entry.rating,
        format: entry.format,
        note: entry.note.slice(0, 250),
      })),
    candidates: picks.map((recommendation) => ({
      ...recommendation,
      book: compact(recommendation.book),
    })),
  };
}
