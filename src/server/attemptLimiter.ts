import type { Db } from "mongodb";
import { ATTEMPTS } from "./collections.ts";

interface Limit {
  max: number;
  windowMs: number;
}

/**
 * Wrong PINs allowed before a lockout. The second limit covers guesses spread
 * over many addresses: a six digit PIN has only a million values.
 */
export const PIN_LIMITS = {
  client: { max: 5, windowMs: 15 * 60_000 },
  everyone: { max: 30, windowMs: 60 * 60_000 },
} satisfies Record<string, Limit>;

const EVERYONE = "everyone";

interface Counter {
  _id: string;
  failures: number;
  expiresAt: Date;
}

const counters = (db: Db) => db.collection<Counter>(ATTEMPTS);

/** Counts one attempt and says whether it may go ahead. Atomic in the database. */
async function spend(db: Db, key: string, limit: Limit, now: number) {
  const expired = { $lte: [{ $ifNull: ["$expiresAt", new Date(0)] }, new Date(now)] };
  const next = { $add: [{ $ifNull: ["$failures", 0] }, 1] };
  const counter = await counters(db).findOneAndUpdate(
    { _id: key },
    [
      {
        $set: {
          failures: { $cond: [expired, 1, next] },
          // Reaching the limit locks for a full window from that moment.
          expiresAt: {
            $cond: [
              { $or: [expired, { $eq: [next, limit.max] }] },
              new Date(now + limit.windowMs),
              "$expiresAt",
            ],
          },
        },
      },
    ],
    { upsert: true, returnDocument: "after" },
  );
  const { failures, expiresAt } = counter!;
  return {
    allowed: failures <= limit.max,
    retryAfter: Math.ceil((expiresAt.getTime() - now) / 1000),
  };
}

/**
 * Called before the PIN is compared, so that guesses sent in parallel cannot
 * all slip through. A correct PIN hands its attempt back.
 */
export async function reserveAttempt(db: Db, client: string, now = Date.now()) {
  const own = await spend(db, client, PIN_LIMITS.client, now);
  // A locked address must not use up everyone else's allowance.
  if (!own.allowed) return own;
  return spend(db, EVERYONE, PIN_LIMITS.everyone, now);
}

export async function forgiveAttempt(db: Db, client: string) {
  await counters(db).deleteOne({ _id: client });
  await counters(db).updateOne({ _id: EVERYONE, failures: { $gt: 0 } }, { $inc: { failures: -1 } });
}
