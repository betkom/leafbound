import { getDb } from "../../db";
import { normalizeProfile, type Profile } from "./recommendations";
export async function readProfile(userId: string): Promise<Profile> {
  const row = getDb()
    .prepare(
      "SELECT preferences,entries,custom_books FROM reader_profiles WHERE user_id=?",
    )
    .get(userId) as
    | { preferences: string; entries: string; custom_books: string }
    | undefined;
  return normalizeProfile(
    row
      ? {
          preferences: JSON.parse(row.preferences),
          entries: JSON.parse(row.entries),
          customBooks: JSON.parse(row.custom_books),
        }
      : {},
  );
}
export async function writeProfile(userId: string, p: Profile) {
  getDb()
    .prepare(
      `INSERT INTO reader_profiles(user_id,preferences,entries,custom_books,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET preferences=excluded.preferences,entries=excluded.entries,custom_books=excluded.custom_books,updated_at=excluded.updated_at`,
    )
    .run(
      userId,
      JSON.stringify(p.preferences),
      JSON.stringify(p.entries),
      JSON.stringify(p.customBooks || []),
      new Date().toISOString(),
    );
}
