import { describe, expect, it } from "vitest";
import {
  addDays,
  daysBetween,
  formatClock,
  formatDay,
  formatDuration,
  isValidTimeZone,
  localDay,
  localMinutes,
  parseTimeOfDay,
  weekday,
} from "./dates";

describe("localDay / localMinutes", () => {
  // 2026-12-07 03:30 UTC is still Dec 6 in New York (22:30) but Dec 7 in Tokyo (12:30).
  const at = new Date("2026-12-07T03:30:00Z");

  it("uses the owner's time zone, not UTC", () => {
    expect(localDay("America/New_York", at)).toBe("2026-12-06");
    expect(localDay("Asia/Tokyo", at)).toBe("2026-12-07");
    expect(localDay("UTC", at)).toBe("2026-12-07");
    expect(localDay("Asia/Kathmandu", new Date("2026-12-06T18:14:00Z"))).toBe("2026-12-06");
    expect(localDay("Asia/Kathmandu", new Date("2026-12-06T18:15:00Z"))).toBe("2026-12-07");
  });

  it("gives minutes since local midnight", () => {
    expect(localMinutes("America/New_York", at)).toBe(22 * 60 + 30);
    expect(localMinutes("Asia/Tokyo", at)).toBe(12 * 60 + 30);
    expect(localMinutes("UTC", new Date("2026-12-07T00:00:00Z"))).toBe(0);
  });

  it("handles daylight-saving days", () => {
    // US clocks spring forward on 2026-03-08.
    expect(localDay("America/New_York", new Date("2026-03-08T04:59:00Z"))).toBe("2026-03-07");
    expect(localDay("America/New_York", new Date("2026-03-08T05:00:00Z"))).toBe("2026-03-08");
  });
});

describe("day arithmetic", () => {
  it("adds days across months, years, and DST", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
    expect(addDays("2026-03-08", 1)).toBe("2026-03-09");
    expect(daysBetween("2026-12-01", "2026-12-06")).toBe(5);
  });

  it("knows the weekday", () => {
    expect(weekday("2026-12-06")).toBe(0); // Sunday
    expect(formatDay("2026-12-05")).toBe("Sat, Dec 5");
  });
});

describe("time of day", () => {
  it("parses HH:MM and HH:MM:SS", () => {
    expect(parseTimeOfDay("20:00")).toBe(1200);
    expect(parseTimeOfDay("07:05:00")).toBe(425);
    expect(parseTimeOfDay("24:00")).toBeNull();
    expect(parseTimeOfDay("8pm")).toBeNull();
  });

  it("formats clocks and durations", () => {
    expect(formatClock(20 * 60)).toBe("8:00 pm");
    expect(formatClock(0)).toBe("12:00 am");
    expect(formatClock(12 * 60 + 5)).toBe("12:05 pm");
    expect(formatDuration(166)).toBe("2h 46m");
    expect(formatDuration(46)).toBe("46m");
  });
});

describe("isValidTimeZone", () => {
  it("accepts IANA names and rejects junk", () => {
    expect(isValidTimeZone("Asia/Kathmandu")).toBe(true);
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
  });
});
