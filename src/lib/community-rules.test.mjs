import { describe, expect, test } from "bun:test";
import { communityScore, ratingSchema } from "./community-rules";

describe("community rewards", () => {
  test("a place comment gives its author 10 points", () => {
    expect(communityScore(0, 0, 1, 0)).toBe(10);
    expect(communityScore(0, 0, 3, 0)).toBe(30);
  });
  test("each object view gives its author 5 points", () => {
    expect(communityScore(0, 0, 0, 1)).toBe(5);
    expect(communityScore(0, 0, 0, 500)).toBe(2500);
  });
  test("ratings accept only whole stars from 1 to 10", () => {
    expect(ratingSchema.parse(1)).toBe(1);
    expect(ratingSchema.parse(10)).toBe(10);
    for (const rating of [0, 11, 1.5]) expect(ratingSchema.safeParse(rating).success).toBe(false);
  });
});