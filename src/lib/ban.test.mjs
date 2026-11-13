import { describe, expect, test } from "bun:test";
import { isBanActive } from "./urbex";

describe("bans", () => {
  const now = Date.parse("2026-11-13T12:00:00Z");
  test("permanent ban stays active", () => expect(isBanActive({ banned: true, banned_until: null }, now)).toBe(true));
  test("timed ban is active before its end", () => expect(isBanActive({ banned: true, banned_until: "2026-11-13T13:00:00Z" }, now)).toBe(true));
  test("timed ban ends after its end", () => expect(isBanActive({ banned: true, banned_until: "2026-11-13T11:00:00Z" }, now)).toBe(false));
  test("unbanned user is not banned", () => expect(isBanActive({ banned: false, banned_until: null }, now)).toBe(false));
});
