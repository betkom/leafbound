import { z } from "zod";
import type { Book } from "./catalog";
import { bookSchema } from "./book-schema";

const strings = z.array(z.string()).optional().catch(undefined);
export const openLibraryDocument = z.object({
  key: z.string().regex(/^\/works\/OL\d+W$/),
  title: z.string().trim().min(1),
  author_name: strings,
  isbn: strings,
  subject: strings,
  cover_i: z.number().int().positive().optional().catch(undefined),
  first_publish_year: z.number().int().optional().catch(undefined),
  number_of_pages_median: z.number().int().optional().catch(undefined),
});
export const googleDocument = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_-]+$/),
  volumeInfo: z.object({
    title: z.string().trim().min(1),
    authors: strings,
    categories: strings,
    description: z.string().optional(),
    pageCount: z.number().int().optional(),
    publishedDate: z.string().optional(),
    industryIdentifiers: z
      .array(z.object({ type: z.string(), identifier: z.string() }))
      .optional(),
  }),
});
export function normalizeSubjects(values: string[] = []) {
  return [
    ...new Set(
      values.map((s) => s.trim().toLowerCase().slice(0, 100)).filter(Boolean),
    ),
  ].slice(0, 100);
}
export function genreFor(values: string[]) {
  const text = values.join(" ");
  if (/science fiction/i.test(text)) return "Science fiction";
  if (/fantasy/i.test(text)) return "Fantasy";
  if (/mystery|detective/i.test(text)) return "Mystery";
  if (/romance/i.test(text)) return "Romance";
  if (/biograph|memoir/i.test(text)) return "Memoir";
  if (/non[- ]?fiction/i.test(text)) return "Nonfiction";
  if (/\bfiction\b/i.test(text)) return "Literary fiction";
  return "Unclassified";
}
const validIsbn = (values: string[]) =>
  values.find((s) => /^\d{13}$/.test(s)) ||
  values.find((s) => /^\d{9}[\dX]$/.test(s)) ||
  "";
const bounded = (n: number | undefined, max: number) =>
  Math.min(max, Math.max(0, n || 0));

export function fromOpenLibrary(
  data: z.infer<typeof openLibraryDocument>,
): Book {
  const categories = normalizeSubjects(data.subject);
  return bookSchema.parse({
    id: "openlibrary-" + data.key.split("/").pop(),
    title: data.title.slice(0, 240),
    author: (data.author_name?.join(", ") || "Unknown author").slice(0, 240),
    isbn: validIsbn(data.isbn || []),
    genre: genreFor(categories),
    subjects: categories,
    tags: [],
    ...(data.cover_i ? { coverId: data.cover_i } : {}),
    description: "",
    pages: bounded(data.number_of_pages_median, 100000),
    year: bounded(data.first_publish_year, 3000),
    color: "#657d66",
  });
}
export function fromGoogle(data: z.infer<typeof googleDocument>): Book {
  const v = data.volumeInfo;
  const categories = normalizeSubjects(v.categories);
  return bookSchema.parse({
    id: `google-${data.id}`,
    title: v.title.slice(0, 240),
    author: (v.authors?.join(", ") || "Unknown author").slice(0, 240),
    isbn: validIsbn((v.industryIdentifiers || []).map((i) => i.identifier)),
    genre: genreFor(categories),
    subjects: categories,
    tags: [],
    description: (v.description || "").replace(/<[^>]*>/g, "").slice(0, 4000),
    pages: bounded(v.pageCount, 100000),
    year: bounded(Number(v.publishedDate?.slice(0, 4)) || 0, 3000),
    color: "#657d66",
  });
}
