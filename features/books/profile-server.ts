import { getDb } from "../../db";
import { enrichBookFromCache } from "./book-details-server";
import { normalizeProfile, type Profile } from "./recommendations";
export async function readProfile(userId: string): Promise<Profile> {
  const row = getDb()
    .prepare(
      "SELECT preferences,entries,custom_books FROM reader_profiles WHERE user_id=?",
    )
    .get(userId) as
    { preferences: string; entries: string; custom_books: string } | undefined;
  const profile = normalizeProfile(
    row
      ? {
          preferences: JSON.parse(row.preferences),
          entries: JSON.parse(row.entries),
          customBooks: JSON.parse(row.custom_books),
        }
      : {},
  );
  profile.dismissedBookIds = (
    getDb()
      .prepare(
        "SELECT book_id FROM dismissed_recommendations WHERE user_id=? ORDER BY book_id",
      )
      .all(userId) as { book_id: string }[]
  ).map((row) => row.book_id);
  profile.customBooks = profile.customBooks?.map(enrichBookFromCache);
  return profile;
}
export async function writeProfile(userId: string, profile: Profile) {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(
      `INSERT INTO reader_profiles(user_id,preferences,entries,custom_books,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET preferences=excluded.preferences,entries=excluded.entries,custom_books=excluded.custom_books,updated_at=excluded.updated_at`,
    ).run(
      userId,
      JSON.stringify(profile.preferences),
      JSON.stringify(profile.entries),
      JSON.stringify(profile.customBooks || []),
      new Date().toISOString(),
    );
    // Dismissals survive stale clients, profile imports, and ordinary shelf edits.
    const dismiss = db.prepare(
      "INSERT OR IGNORE INTO dismissed_recommendations(user_id,book_id) VALUES(?,?)",
    );
    for (const bookId of profile.dismissedBookIds || [])
      dismiss.run(userId, bookId);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
