import type { Book } from "./catalog";
export function bookFeatures(book: Book) {
  return [
    ...new Set([
      book.genre,
      ...(book.subjects || []),
      ...(book.collections || []),
      ...book.tags,
    ]),
  ];
}
export function matchesCategory(book: Book, category: string) {
  return category === "All books" || bookFeatures(book).includes(category);
}
