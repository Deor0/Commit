import { ConfigError } from "@/lib/server/env";

/** A one-line fix for a failed data read, shown in place of the page. */
export function setupMessage(error: unknown): string {
  if (error instanceof ConfigError) return error.message;
  const code = (error as { code?: unknown } | null)?.code;
  if (code === "42P01") return "The database schema is missing. Run `npm run db:migrate`.";
  if (code === "42703") return "The database schema is out of date. Run `npm run db:migrate`.";
  const message = error instanceof Error ? error.message : "";
  if (code === "ECONNREFUSED" || code === "ENOTFOUND" || /timeout.*connect|connection timeout/i.test(message)) {
    return "Cannot reach Postgres. Check that DATABASE_URL points at your database.";
  }
  if (code === "28P01" || code === "3D000") {
    return "Postgres rejected the connection. Check the credentials and database name in DATABASE_URL.";
  }
  console.error(`Commit failed to load data: ${message || "unknown error"}`);
  return "Commit could not load your data. Check the server logs.";
}
