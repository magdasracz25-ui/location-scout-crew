import { expect, test } from "bun:test";
import { matchesPlace, socialUrl, PROVINCES } from "./catalogue";

test("places are filtered by name, province and type together", () => {
  const p = { title: "Młyn", province: "warmińsko-mazurskie", place_type: "Fabryka / przemysł" };
  expect(matchesPlace(p, "młyn", "warmińsko-mazurskie", "Fabryka / przemysł")).toBe(true);
  expect(matchesPlace(p, "młyn", "mazowieckie", "Fabryka / przemysł")).toBe(false);
  expect(matchesPlace(p, "młyn", "warmińsko-mazurskie", "Szpital")).toBe(false);
  expect(PROVINCES).toHaveLength(16);
});
test("social usernames open the correct platform and unsafe URLs never become links", () => {
  expect(socialUrl("TikTok", "@nullzone")).toBe("https://www.tiktok.com/@nullzone");
  expect(socialUrl("Instagram", "nullzone")).toBe("https://www.instagram.com/nullzone/");
  expect(socialUrl("Telegram", "@nullzone")).toBe("https://t.me/nullzone");
  expect(socialUrl("Discord", "https://discord.gg/DjCrNp5uDx")).toBe("https://discord.gg/DjCrNp5uDx");
  expect(socialUrl("Discord", "nick")).toBeUndefined();
  expect(socialUrl("TikTok", "https://evil.example/nullzone")).toBeUndefined();
  expect(socialUrl("TikTok", "javascript:alert(1)")).toBeUndefined();
});