import { expect, test } from "bun:test";
import { canShowPlaceAds } from "./adsense";

const description = Array.from({ length: 100 }, () => "opis").join(" ");

test("only approved places can display Google ads", () => {
  expect(canShowPlaceAds({ status: "approved", description }, true)).toBe(true);
  expect(canShowPlaceAds({ status: "pending", description }, true)).toBe(false);
  expect(canShowPlaceAds({ status: "rejected", description }, true)).toBe(false);
});
test("empty, loading and short content cannot display Google ads", () => {
  expect(canShowPlaceAds(null, true)).toBe(false);
  expect(canShowPlaceAds(undefined, true)).toBe(false);
  expect(canShowPlaceAds({ status: "approved", description: null }, true)).toBe(false);
  expect(canShowPlaceAds({ status: "approved", description: "Krótki opis" }, true)).toBe(false);
  expect(canShowPlaceAds({ status: "approved", description: description.split(" ").slice(1).join(" ") }, true)).toBe(false);
});
test("a place needs a successfully rendered photo before loading Google ads", () => {
  expect(canShowPlaceAds({ status: "approved", description }, false)).toBe(false);
  expect(canShowPlaceAds({ status: "approved", description }, true)).toBe(true);
});