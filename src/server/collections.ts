import type { Db } from "mongodb";

export const QUOTES = "personalised_quotes";
export const ATTEMPTS = "studio_attempts";

/** Safe to run repeatedly: existing indexes are left alone. */
export async function ensureIndexes(db: Db) {
  await Promise.all([
    db.collection(QUOTES).createIndex({ shareId: 1 }, { unique: true }),
    db.collection(QUOTES).createIndex({ createdAt: -1, _id: -1 }),
    // Expired rate limit counters are cleared by the database itself.
    db.collection(ATTEMPTS).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]);
}
