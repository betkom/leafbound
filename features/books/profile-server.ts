import { eq } from "drizzle-orm";
import { getDb } from "../../db";
import { readerProfiles } from "../../db/schema";
import { defaults, type Profile } from "./recommendations";
export async function readProfile(userId: string): Promise<Profile> {
  const [row] = await getDb()
    .select()
    .from(readerProfiles)
    .where(eq(readerProfiles.userId, userId))
    .limit(1);
  return row
    ? {
        preferences: { ...defaults, ...JSON.parse(row.preferences) },
        entries: JSON.parse(row.entries),
        customBooks: JSON.parse(row.customBooks),
      }
    : { preferences: { ...defaults }, entries: [] };
}
export async function writeProfile(userId: string, p: Profile) {
  const row = {
    userId,
    preferences: JSON.stringify(p.preferences),
    entries: JSON.stringify(p.entries),
    customBooks: JSON.stringify(p.customBooks || []),
    updatedAt: new Date().toISOString(),
  };
  await getDb()
    .insert(readerProfiles)
    .values(row)
    .onConflictDoUpdate({ target: readerProfiles.userId, set: row });
}
