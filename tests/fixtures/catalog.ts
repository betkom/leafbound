import type { Book } from "../../features/books/catalog";

// Fixed examples belong only in tests; production discovery comes from the provider.
const base: Book = {
  id: "hail-mary",
  title: "Project Hail Mary",
  author: "Andy Weir",
  isbn: "9780593135204",
  genre: "Science fiction",
  tags: ["hopeful", "science", "adventure", "fast-paced", "friendship"],
  subjects: ["space exploration"],
  description: "A science fiction test book.",
  pages: 496,
  color: "#657d66",
  year: 2021,
};
export const catalog: Book[] = [
  base,
  { ...base, id: "martian", title: "The Martian", isbn: "9780553418026" },
  {
    ...base,
    id: "circe",
    title: "Circe",
    author: "Madeline Miller",
    isbn: "9780316556347",
    genre: "Fantasy",
    subjects: ["greek mythology"],
    tags: ["mythology", "lyrical"],
  },
  {
    ...base,
    id: "memoir",
    title: "A Reader's Memoir",
    author: "Example Writer",
    isbn: "",
    genre: "Memoir",
    subjects: ["travel"],
    tags: ["reflective"],
  },
];
export const trendingWorks = catalog.map((book, index) => ({
  key: `/works/OL${index + 1}W`,
  title: book.title,
  author_name: [book.author],
  isbn: book.isbn ? [book.isbn] : [],
  subject: [book.genre, ...(book.subjects || []), ...book.tags],
  first_publish_year: book.year,
  number_of_pages_median: book.pages,
  cover_i: index + 100,
}));
