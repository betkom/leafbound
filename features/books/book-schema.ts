import { z as zod } from "zod";

export const bookSchema = zod.object({
  id: zod.string().regex(/^(google|openlibrary)-[a-zA-Z0-9_-]+$/),
  title: zod.string().min(1).max(240),
  author: zod.string().min(1).max(240),
  isbn: zod.string().regex(/^(?:\d{9}[\dX]|\d{13})?$/),
  genre: zod.string().min(1).max(100),
  subjects: zod.array(zod.string().min(1).max(100)).max(100).optional(),
  collections: zod.array(zod.string().min(1).max(100)).max(100).optional(),
  tags: zod.array(zod.string().min(1).max(50)).max(20),
  coverId: zod.number().int().positive().optional(),
  description: zod.string().max(4000),
  pages: zod.number().int().min(0).max(100000),
  year: zod.number().int().min(0).max(3000),
  color: zod.string().regex(/^#[0-9a-fA-F]{6}$/),
});
