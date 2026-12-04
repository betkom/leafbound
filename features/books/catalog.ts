export type Format = "Paperback" | "Ebook" | "Audiobook";
export type Book = {
  id: string;
  title: string;
  author: string;
  isbn: string;
  genre: string;
  subjects?: string[];
  tags: string[];
  coverId?: number;
  collections?: string[];
  description: string;
  pages: number;
  color: string;
  year: number;
};
export const genres = [
  "Literary fiction",
  "Science fiction",
  "Fantasy",
  "Mystery",
  "Memoir",
  "Nonfiction",
  "Romance",
];
export type TrendingCatalog = {
  books: Book[];
  source: "Open Library";
  sourceUrl: string;
  scope: "global";
  period: "daily";
  fetchedAt: string | null;
  stale: boolean;
  notice?: string;
};
export type BookDetails = {
  book: Book;
  fetchedAt: string | null;
  stale: boolean;
  sources: { name: "Open Library" | "Google Books"; url: string }[];
  notice?: string;
};
