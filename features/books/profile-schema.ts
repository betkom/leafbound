import { z as zod } from "zod";
import { bookSchema } from "./book-schema";

const format = zod.enum(["Paperback", "Ebook", "Audiobook"]);
export const profileSchema = zod.object({
  customBooks: zod.array(bookSchema).max(500).default([]),
  dismissedBookIds: zod
    .array(zod.string().min(1).max(100))
    .max(10000)
    .default([]),
  preferences: zod.object({
    genres: zod.array(zod.string().trim().min(1).max(100)).max(50),
    moods: zod
      .array(
        zod.enum([
          "hopeful",
          "reflective",
          "fast-paced",
          "cozy",
          "emotional",
          "lyrical",
          "science",
          "adventure",
        ]),
      )
      .max(8),
    formats: zod
      .array(format)
      .min(1)
      .max(3)
      .refine((items) => new Set(items).size === items.length),
    country: zod.enum(["CA", "US", "GB"]),
    avoid: zod
      .array(
        zod.enum(["dark", "emotional", "slow", "mythology", "psychological"]),
      )
      .max(5),
    aiConsent: zod.boolean(),
  }),
  entries: zod
    .array(
      zod.object({
        bookId: zod.string().max(100),
        status: zod.enum(["saved", "reading", "finished"]),
        rating: zod.number().int().min(0).max(5),
        format,
        note: zod.string().max(1000),
        updatedAt: zod.string().datetime(),
      }),
    )
    .max(500),
});
