import { describe, expect, it } from "vitest";
import { ConfigError, readAuthSecret, readDatabaseUrl, readMigrationDatabaseUrl } from "./env";

describe("readDatabaseUrl", () => {
  it("requires DATABASE_URL", () => {
    expect(() => readDatabaseUrl({})).toThrow(ConfigError);
    expect(() => readDatabaseUrl({ DATABASE_URL: "  " })).toThrow("DATABASE_URL is not set");
    expect(readDatabaseUrl({ DATABASE_URL: "postgres://localhost/commit" })).toBe("postgres://localhost/commit");
  });
});

describe("readMigrationDatabaseUrl", () => {
  it("prefers the direct connection", () => {
    expect(readMigrationDatabaseUrl({ DATABASE_URL: "pooled", DATABASE_URL_UNPOOLED: "direct" })).toBe("direct");
    expect(readMigrationDatabaseUrl({ DATABASE_URL: "pooled", DATABASE_URL_UNPOOLED: "" })).toBe("pooled");
  });
});

describe("readAuthSecret", () => {
  it("treats blank as unset", () => {
    expect(readAuthSecret({})).toBeUndefined();
    expect(readAuthSecret({ AUTH_SECRET: " " })).toBeUndefined();
    expect(readAuthSecret({ AUTH_SECRET: "s3cret" })).toBe("s3cret");
  });
});
