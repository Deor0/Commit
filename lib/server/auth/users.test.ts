import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "@/tests/support/db";
import { createTestUser, TEST_PASSWORD } from "@/tests/support/users";
import { listTabs } from "../tabs";
import { ownerExists, registerOwner, signUpSchema, updateTimezone, verifyCredentials } from "./users";

let db: TestDb;

beforeEach(async () => {
  db = await createTestDb();
});

afterEach(async () => {
  await db.close();
});

describe("registerOwner", () => {
  const input = { email: "me@example.com", password: "long enough", name: "Me", timezone: "Asia/Kathmandu" };

  it("creates the owner with a home tab", async () => {
    const result = await registerOwner(db, input);
    expect(result).toMatchObject({ status: "created", user: { email: "me@example.com", timezone: "Asia/Kathmandu" } });
    if (result.status !== "created") throw new Error("expected created");
    expect((await listTabs(db, result.user.id)).map((tab) => tab.kind)).toEqual(["home"]);
    expect(await ownerExists(db)).toBe(true);
  });

  it("refuses a second account: Commit is single-owner", async () => {
    await registerOwner(db, input);
    expect(await registerOwner(db, { ...input, email: "someone-else@example.com" })).toEqual({
      status: "owner_exists",
    });
    const { rows } = await db.query("SELECT id FROM users");
    expect(rows).toHaveLength(1);
  });
});

describe("signUpSchema", () => {
  it("falls back to UTC for an unknown time zone", () => {
    const parsed = signUpSchema.parse({
      email: "me@example.com",
      password: "long enough",
      confirmPassword: "long enough",
      timezone: "Mars/Olympus",
    });
    expect(parsed.timezone).toBe("UTC");
  });
});

describe("verifyCredentials", () => {
  it("accepts the right password and normalizes the email", async () => {
    await createTestUser(db, { email: "me@example.com" });
    expect(await verifyCredentials(db, { email: " ME@example.com ", password: TEST_PASSWORD })).toMatchObject({
      email: "me@example.com",
    });
  });

  it("rejects a wrong password, an unknown email, and junk", async () => {
    await createTestUser(db, { email: "me@example.com" });
    expect(await verifyCredentials(db, { email: "me@example.com", password: "nope" })).toBeNull();
    expect(await verifyCredentials(db, { email: "who@example.com", password: TEST_PASSWORD })).toBeNull();
    expect(await verifyCredentials(db, null)).toBeNull();
  });
});

describe("updateTimezone", () => {
  it("only stores real time zones", async () => {
    const userId = await createTestUser(db);
    expect(await updateTimezone(db, userId, "Nope/Nowhere")).toBe(false);
    expect(await updateTimezone(db, userId, "Europe/Lisbon")).toBe(true);
    const { rows } = await db.query<{ timezone: string }>("SELECT timezone FROM users");
    expect(rows[0].timezone).toBe("Europe/Lisbon");
  });
});
