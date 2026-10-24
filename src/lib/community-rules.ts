import { z } from "zod";

export const ratingSchema = z.number().int().min(1).max(10);
export const badgeSchema = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(500),
  icon: z.enum(["award", "crown", "camera", "compass", "star", "eye", "shield", "heart"]),
});

export function communityScore(places: number, photos: number, comments: number, views: number) {
  return places * 10 + photos * 2 + comments * 10 + views * 5;
}