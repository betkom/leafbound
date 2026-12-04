import { sqliteTable, text } from "drizzle-orm/sqlite-core";
export const readerProfiles = sqliteTable("reader_profiles", {
  userId: text("user_id").primaryKey(),
  preferences: text("preferences").notNull(),
  entries: text("entries").notNull(),
  customBooks: text("custom_books").notNull().default("[]"),
  updatedAt: text("updated_at").notNull(),
});
