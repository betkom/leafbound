import { z as zod } from "zod";
import { bookSchema } from "./book-schema";
import type { Book } from "./catalog";

const strings = zod.array(zod.string()).optional().catch(undefined);
export const openLibraryDocument = zod.object({
  key: zod.string().regex(/^\/works\/OL\d+W$/),
  title: zod.string().trim().min(1),
  author_name: strings,
  isbn: strings,
  subject: strings,
  cover_i: zod.number().int().positive().optional().catch(undefined),
  first_publish_year: zod.number().int().optional().catch(undefined),
  number_of_pages_median: zod.number().int().optional().catch(undefined),
});
export const googleDocument = zod.object({
  id: zod.string().regex(/^[a-zA-Z0-9_-]+$/),
  volumeInfo: zod.object({
    title: zod.string().trim().min(1),
    authors: strings,
    categories: strings,
    description: zod.string().optional(),
    pageCount: zod.number().int().optional(),
    publishedDate: zod.string().optional(),
    industryIdentifiers: zod
      .array(zod.object({ type: zod.string(), identifier: zod.string() }))
      .optional(),
  }),
});
export function normalizeSubjects(values: string[] = []) {
  return [
    ...new Set(
      values
        .map((subject) => subject.trim().toLowerCase().slice(0, 100))
        .filter(Boolean),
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
  values.find((isbn) => /^\d{13}$/.test(isbn)) ||
  values.find((value) => /^\d{9}[\dX]$/.test(value)) ||
  "";
const bounded = (total: number | undefined, max: number) =>
  Math.min(max, Math.max(0, total || 0));

export function fromOpenLibrary(
  data: zod.infer<typeof openLibraryDocument>,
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
export function fromGoogle(data: zod.infer<typeof googleDocument>): Book {
  const volume = data.volumeInfo;
  const categories = normalizeSubjects(volume.categories);
  return bookSchema.parse({
    id: `google-${data.id}`,
    title: volume.title.slice(0, 240),
    author: (volume.authors?.join(", ") || "Unknown author").slice(0, 240),
    isbn: validIsbn(
      (volume.industryIdentifiers || []).map(
        (industryIdentifier) => industryIdentifier.identifier,
      ),
    ),
    genre: genreFor(categories),
    subjects: categories,
    tags: [],
    description: (volume.description || "")
      .replace(/<[^>]*>/g, "")
      .slice(0, 4000),
    pages: bounded(volume.pageCount, 100000),
    year: bounded(Number(volume.publishedDate?.slice(0, 4)) || 0, 3000),
    color: "#657d66",
  });
}
