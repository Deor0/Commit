import bcrypt from "bcryptjs";
import { z } from "zod";
import { isValidTimeZone } from "@/lib/dates";
import { HOME_COLOR } from "@/lib/tab-style";
import type { Db, Queryable } from "../db/types";

/**
 * The single owner: email + password sign-in, and the one-time owner sign-up.
 * Commit is private and single-owner, so sign-up closes once an owner exists.
 */

export type User = {
  id: string;
  email: string;
  name: string | null;
  timezone: string;
};

/** bcrypt work factor. 12 rounds is roughly 0.25s per hash on a laptop. */
export const BCRYPT_ROUNDS = 12;
export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt ignores everything past 72 bytes, so longer passwords are rejected rather than silently truncated. */
export const PASSWORD_MAX_BYTES = 72;

const emailSchema = z
  .string({ error: "Enter your email address" })
  .trim()
  .toLowerCase()
  .min(1, "Enter your email address")
  .max(254, "That email address is too long")
  .pipe(z.email("Enter a valid email address"));

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string({ error: "Enter your password" }).min(1, "Enter your password"),
});

export const signUpSchema = z
  .object({
    name: z.preprocess(
      (value) => (typeof value === "string" && value.trim() !== "" ? value.trim() : undefined),
      z.string().max(100, "Keep your name under 100 characters").optional(),
    ),
    email: emailSchema,
    password: z
      .string({ error: "Choose a password" })
      .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
      .refine((value) => Buffer.byteLength(value, "utf8") <= PASSWORD_MAX_BYTES, "That password is too long"),
    confirmPassword: z.string({ error: "Confirm your password" }),
    // Sent by the browser; anything unusable falls back to UTC (changeable in Settings).
    timezone: z.preprocess(
      (value) => (typeof value === "string" && isValidTimeZone(value.trim()) ? value.trim() : "UTC"),
      z.string(),
    ),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export type SignUpInput = z.infer<typeof signUpSchema>;

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

/** First error message per field, for showing next to form inputs. */
export function fieldErrors<K extends string>(error: z.ZodError): FieldErrors<K> {
  const errors: FieldErrors<K> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !(key in errors)) errors[key as K] = issue.message;
  }
  return errors;
}

// A real hash to compare against when the email is unknown, so a wrong email
// takes as long as a wrong password and response timing does not reveal
// which emails have accounts.
let dummyHash: Promise<string> | undefined;
function getDummyHash(): Promise<string> {
  dummyHash ??= bcrypt.hash("commit-dummy-password", BCRYPT_ROUNDS);
  return dummyHash;
}

/**
 * The Credentials `authorize` check: returns the user when the email and
 * password match, otherwise null. Never says which of the two was wrong.
 */
export async function verifyCredentials(db: Queryable, credentials: unknown): Promise<User | null> {
  const parsed = signInSchema.safeParse(credentials);
  if (!parsed.success) return null;
  const { email, password } = parsed.data;
  if (Buffer.byteLength(password, "utf8") > PASSWORD_MAX_BYTES) return null;

  const { rows } = await db.query<User & { password_hash: string }>(
    "SELECT id, email, name, timezone, password_hash FROM users WHERE email = $1",
    [email],
  );
  const user = rows[0];
  const matches = await bcrypt.compare(password, user?.password_hash ?? (await getDummyHash()));
  if (!user || !matches) return null;
  return { id: user.id, email: user.email, name: user.name, timezone: user.timezone };
}

export async function ownerExists(db: Queryable): Promise<boolean> {
  const { rows } = await db.query<{ exists: boolean }>("SELECT EXISTS (SELECT 1 FROM users) AS exists");
  return rows[0].exists;
}

export async function getUserById(db: Queryable, id: string): Promise<User | null> {
  const { rows } = await db.query<User>("SELECT id, email, name, timezone FROM users WHERE id = $1", [id]);
  return rows[0] ?? null;
}

/** Create the fixed home tab for a user if it is missing. */
export async function ensureHomeTab(db: Queryable, userId: string): Promise<void> {
  await db.query(
    `INSERT INTO tabs (user_id, kind, slug, name, icon, color, rule, position)
     VALUES ($1, 'home', 'home', 'Home', '📓', $2, 'A note about your day.', 0)
     ON CONFLICT DO NOTHING`,
    [userId, HOME_COLOR],
  );
}

export type RegisterResult = { status: "created"; user: User } | { status: "owner_exists" };

/**
 * Create the owner with a bcrypt-hashed password, plus their home tab. Only
 * the first account can be created: the table lock makes two concurrent
 * sign-ups queue, so the second one sees the first owner and is refused.
 */
export async function registerOwner(
  db: Db,
  input: Pick<SignUpInput, "email" | "password" | "name" | "timezone">,
): Promise<RegisterResult> {
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  return db.transaction(async (tx) => {
    await tx.query("LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE");
    if (await ownerExists(tx)) return { status: "owner_exists" };
    const { rows } = await tx.query<User>(
      `INSERT INTO users (email, name, password_hash, timezone) VALUES ($1, $2, $3, $4)
       RETURNING id, email, name, timezone`,
      [input.email, input.name ?? null, passwordHash, input.timezone],
    );
    const user = rows[0];
    await ensureHomeTab(tx, user.id);
    return { status: "created", user };
  });
}

export async function updateTimezone(db: Queryable, userId: string, timezone: string): Promise<boolean> {
  if (!isValidTimeZone(timezone)) return false;
  await db.query("UPDATE users SET timezone = $2, updated_at = now() WHERE id = $1", [userId, timezone]);
  return true;
}
