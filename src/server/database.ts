import "server-only";
import { MongoClient, type Db } from "mongodb";
import { ensureIndexes } from "./collections";

// One connection per server instance, reused between requests and hot reloads.
const cache = globalThis as typeof globalThis & { studioDatabase?: Promise<Db> };

export const hasDatabase = () => !!process.env.MONGODB_URI;

async function connect(uri: string): Promise<Db> {
  const client = new MongoClient(uri, {
    maxPoolSize: 5,
    maxIdleTimeMS: 60_000,
    serverSelectionTimeoutMS: 8_000,
  });
  try {
    await client.connect();
    const db = client.db(process.env.MONGODB_DB || "pi_infinite_bloom");
    await ensureIndexes(db);
    return db;
  } catch (error) {
    await client.close().catch(() => {});
    throw error;
  }
}

export function getDatabase(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) return Promise.reject(new Error("MONGODB_URI is not set"));
  cache.studioDatabase ??= connect(uri).catch((error: unknown) => {
    // The next request tries again.
    cache.studioDatabase = undefined;
    throw error;
  });
  return cache.studioDatabase;
}
