import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
let database: DatabaseSync | undefined;
export function getDb(): DatabaseSync {
  if (database) return database;
  const filename =
    process.env.DATABASE_PATH || path.resolve("data/leafbound.db");
  mkdirSync(path.dirname(filename), { recursive: true, mode: 0o700 });
  database = new DatabaseSync(filename);
  database.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,google_sub TEXT UNIQUE NOT NULL,email TEXT NOT NULL,name TEXT NOT NULL,created_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,expires_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS reader_profiles(user_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,preferences TEXT NOT NULL,entries TEXT NOT NULL,custom_books TEXT NOT NULL DEFAULT '[]',updated_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS dismissed_recommendations(user_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,book_id TEXT NOT NULL,PRIMARY KEY(user_id,book_id));
 CREATE TABLE IF NOT EXISTS catalog_snapshots(key TEXT PRIMARY KEY,payload TEXT NOT NULL,fetched_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS catalog_books(id TEXT PRIMARY KEY,payload TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS book_details(book_id TEXT PRIMARY KEY,payload TEXT NOT NULL,expires_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS login_attempts(key TEXT PRIMARY KEY,count INTEGER NOT NULL,reset_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS oauth_attempts(state_hash TEXT PRIMARY KEY,verifier TEXT NOT NULL,nonce TEXT NOT NULL,expires_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS agent_cache(key TEXT PRIMARY KEY,answer TEXT NOT NULL,expires_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS agent_usage(user_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,count INTEGER NOT NULL,reset_at INTEGER NOT NULL);`);
  return database;
}
