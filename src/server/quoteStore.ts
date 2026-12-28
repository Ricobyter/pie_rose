import { randomBytes } from "node:crypto";
import type { Db } from "mongodb";
import { QUOTES } from "./collections.ts";

export const QUOTES_PER_PAGE = 30;

export interface StoredQuote {
  shareId: string;
  quote: string;
  /** ISO 8601 */
  createdAt: string;
}

interface QuoteDocument {
  shareId: string;
  quote: string;
  createdAt: Date;
}

const quotes = (db: Db) => db.collection<QuoteDocument>(QUOTES);

// `_id` is internal and never leaves the server.
const toQuote = ({ shareId, quote, createdAt }: QuoteDocument): StoredQuote => ({
  shareId,
  quote,
  createdAt: createdAt.toISOString(),
});

/** `quote` must already have passed `checkQuote`. */
export async function createQuote(db: Db, quote: string): Promise<StoredQuote> {
  // 128 random bits: unguessable, and a collision is not a practical event.
  const document = { shareId: randomBytes(16).toString("base64url"), quote, createdAt: new Date() };
  await quotes(db).insertOne({ ...document });
  return toQuote(document);
}

/** Newest first. One extra document is read to know whether there are older ones. */
export async function listQuotes(db: Db, offset = 0) {
  const found = await quotes(db)
    .find()
    .sort({ createdAt: -1, _id: -1 })
    .skip(offset)
    .limit(QUOTES_PER_PAGE + 1)
    .toArray();
  return {
    quotes: found.slice(0, QUOTES_PER_PAGE).map(toQuote),
    more: found.length > QUOTES_PER_PAGE,
  };
}

/** The only thing the public page may learn: the text behind one link. */
export async function findQuote(db: Db, shareId: string): Promise<string | null> {
  const found = await quotes(db).findOne({ shareId }, { projection: { _id: 0, quote: 1 } });
  return found?.quote ?? null;
}

export async function deleteQuote(db: Db, shareId: string): Promise<boolean> {
  return (await quotes(db).deleteOne({ shareId })).deletedCount > 0;
}
