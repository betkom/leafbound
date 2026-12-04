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
export const trendingWorks = catalog.map((b, i) => ({
  key: `/works/OL${i + 1}W`,
  title: b.title,
  author_name: [b.author],
  isbn: b.isbn ? [b.isbn] : [],
  subject: [b.genre, ...(b.subjects || []), ...b.tags],
  first_publish_year: b.year,
  number_of_pages_median: b.pages,
  cover_i: i + 100,
}));
