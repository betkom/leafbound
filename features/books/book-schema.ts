import { z } from "zod";

export const bookSchema = z.object({
  id: z.string().regex(/^(google|openlibrary)-[a-zA-Z0-9_-]+$/),
  title: z.string().min(1).max(240),
  author: z.string().min(1).max(240),
  isbn: z.string().regex(/^(?:\d{9}[\dX]|\d{13})?$/),
  genre: z.string().min(1).max(100),
  subjects: z.array(z.string().min(1).max(100)).max(100).optional(),
  collections: z.array(z.string().min(1).max(100)).max(100).optional(),
  tags: z.array(z.string().min(1).max(50)).max(20),
  coverId: z.number().int().positive().optional(),
  description: z.string().max(4000),
  pages: z.number().int().min(0).max(100000),
  year: z.number().int().min(0).max(3000),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});
