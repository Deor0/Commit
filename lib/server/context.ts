import "server-only";
import { attachDatabasePool } from "@vercel/functions";
import { createPgDb } from "./db/pg";
import type { Db } from "./db/types";
import { readDatabaseUrl } from "./env";

/**
 * The process-wide Postgres pool, built from DATABASE_URL. Cached on
 * globalThis so Next.js dev-mode hot reloads do not leak pools.
 */
const globalCache = globalThis as unknown as { __commitDb?: Db };

export function getDb(): Db {
  if (!globalCache.__commitDb) {
    const db = createPgDb({ connectionString: readDatabaseUrl() });
    // On Vercel Fluid compute, close idle pool clients before the function
    // suspends so connections do not leak. A no-op outside Vercel.
    attachDatabasePool(db.pool);
    globalCache.__commitDb = db;
  }
  return globalCache.__commitDb;
}
