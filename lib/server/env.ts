/**
 * Server-side configuration, read from environment variables (`.env` locally).
 */

export class ConfigError extends Error {}

export function readDatabaseUrl(env: Record<string, string | undefined> = process.env): string {
  const url = env.DATABASE_URL?.trim();
  if (!url) {
    throw new ConfigError("DATABASE_URL is not set. See .env.example.");
  }
  return url;
}

/**
 * The connection string for schema migrations. Neon's pooled `DATABASE_URL`
 * goes through PgBouncer in transaction mode, so migrations prefer the direct
 * `DATABASE_URL_UNPOOLED` when it is set and fall back to `DATABASE_URL`.
 */
export function readMigrationDatabaseUrl(env: Record<string, string | undefined> = process.env): string {
  const unpooled = env.DATABASE_URL_UNPOOLED?.trim();
  return unpooled || readDatabaseUrl(env);
}

/**
 * The Auth.js session secret (`AUTH_SECRET`). Blank counts as unset. Returns
 * undefined when unset, so Auth.js reports its own MissingSecret error.
 */
export function readAuthSecret(env: Record<string, string | undefined> = process.env): string | undefined {
  const value = env.AUTH_SECRET;
  return value !== undefined && value.trim() !== "" ? value : undefined;
}
