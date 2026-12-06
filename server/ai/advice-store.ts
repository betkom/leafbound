import { getDb } from "../../db";

export function readCachedAdvice(cacheKey: string) {
  return getDb()
    .prepare("SELECT answer FROM agent_cache WHERE key=? AND expires_at>?")
    .get(cacheKey, Date.now()) as { answer: string } | undefined;
}

export function recordAdviceRequest(userId: string, timestamp: number) {
  const database = getDb();
  database.prepare("DELETE FROM agent_usage WHERE reset_at<=?").run(timestamp);
  database
    .prepare(
      "INSERT INTO agent_usage(user_id,count,reset_at) VALUES(?,1,?) ON CONFLICT(user_id) DO UPDATE SET count=count+1",
    )
    .run(userId, timestamp + 3600000);
  return database
    .prepare("SELECT count FROM agent_usage WHERE user_id=?")
    .get(userId) as { count: number };
}

export function cacheAdviceAnswer(
  cacheKey: string,
  answer: string,
  timestamp: number,
) {
  const database = getDb();
  database
    .prepare("DELETE FROM agent_cache WHERE expires_at<=?")
    .run(timestamp);
  database
    .prepare(
      "INSERT OR REPLACE INTO agent_cache(key,answer,expires_at) VALUES(?,?,?)",
    )
    .run(cacheKey, answer.slice(0, 4000), timestamp + 3600000);
}
