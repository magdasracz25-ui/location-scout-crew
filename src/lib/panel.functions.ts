import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { OWNER_LOGIN_ALIASES } from "@/lib/urbex";

export const moderatePlace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        placeId: z.string().uuid(),
        action: z.enum(["approve", "reject"]),
        reason: z.string().max(500).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { assertStaff } = await import("./admin.server");
    await assertStaff(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("places")
      .update({
        status: data.action === "approve" ? "approved" : "rejected",
        reject_reason: data.action === "reject" ? (data.reason ?? null) : null,
        reviewed_by: context.userId,
      })
      .eq("id", data.placeId);
    if (error) throw new Error(error.message);
    if (data.action === "approve") {
      try {
        const { getAdminClient } = await import("./admin.server");
        const db = await getAdminClient();
        const { data: place } = await db.from("places").select("author_id").eq("id", data.placeId).maybeSingle();
        if (place) {
          const { error: dup } = await db.from("push_log").insert({ kind: "follow-place", row_id: data.placeId });
          if (!dup) {
            const { data: f } = await db.from("follows").select("follower_id").eq("following_id", place.author_id);
            const { pushToUsers } = await import("./push.server");
            await pushToUsers((f ?? []).map((r) => r.follower_id));
          }
        }
      } catch (e) { console.error("follower push failed", e); }
    }
    return { ok: true };
  });

export const deletePlace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ placeId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { assertStaff, getAdminClient } = await import("./admin.server");
    await assertStaff(context.supabase, context.userId);
    const admin = await getAdminClient();

    const { data: photos } = await admin.from("place_photos").select("path, uploaded_by, place_id").eq("place_id", data.placeId);
    const safePaths = (photos ?? []).filter((p) => p.path.startsWith(`${p.uploaded_by}/${p.place_id}/`) && !p.path.includes("..")).map((p) => p.path);
    if (safePaths.length) {
      await admin.storage.from("urbex").remove(safePaths);
    }
    const { error } = await admin.from("places").delete().eq("id", data.placeId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deletePhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ photoId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { assertStaff, getAdminClient } = await import("./admin.server");
    await assertStaff(context.supabase, context.userId);
    const admin = await getAdminClient();

    const { data: photo, error: readError } = await admin
      .from("place_photos")
      .select("path, uploaded_by, place_id")
      .eq("id", data.photoId)
      .maybeSingle();
    if (readError) throw new Error(readError.message);
    if (!photo) throw new Error("Nie znaleziono zdjęcia.");

    if (photo.path.startsWith(`${photo.uploaded_by}/${photo.place_id}/`) && !photo.path.includes("..")) {
      await admin.storage.from("urbex").remove([photo.path]);
    }
    const { error } = await admin.from("place_photos").delete().eq("id", data.photoId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        username: z.string().trim().min(3).max(30),
        bio: z.string().max(500).optional(),
        tiktok: z.string().max(50).optional(),
        discord: z.string().max(50).optional(),
        telegram: z.string().max(50).optional(),
        instagram: z.string().max(50).optional(),
        avatar_url: z.string().nullable().optional(),
        banner_path: z.string().nullable().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    if (OWNER_LOGIN_ALIASES.some((a) => a.toLowerCase() === data.username.toLowerCase())) {
      const { assertOwner } = await import("./admin.server");
      await assertOwner(context.supabase, context.userId);
    }
    for (const [kind, path] of [["avatar", data.avatar_url], ["banner", data.banner_path]] as const) {
      if (!path) continue;
      if (!path.startsWith(`${context.userId}/${kind}/`) || !/^[a-f0-9-]{36}\/(avatar|banner)\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(path)) throw new Error("Nieprawidłowy plik profilu.");
      const { data: image, error } = await context.supabase.storage.from("profile-media").download(path);
      if (error || !image || image.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(image.type)) throw new Error("Wybierz zdjęcie JPG, PNG lub WebP do 5 MB.");
    }
    const { error } = await context.supabase
      .from("profiles")
      .update({
        username: data.username,
        bio: data.bio ?? "",
        tiktok: data.tiktok ?? "",
        discord: data.discord ?? "",
        telegram: data.telegram ?? "",
        instagram: data.instagram ?? "",
        ...(data.avatar_url !== undefined ? { avatar_url: data.avatar_url } : {}),
        ...(data.banner_path !== undefined ? { banner_path: data.banner_path } : {}),
      })
      .eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const createBanRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({ targetUserId: z.string().uuid(), reason: z.string().trim().min(3).max(500) })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { assertStaff } = await import("./admin.server");
    await assertStaff(context.supabase, context.userId);
    const { error } = await context.supabase.from("ban_requests").insert({
      requested_by: context.userId,
      target_user_id: data.targetUserId,
      reason: data.reason,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const resolveBanRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({ requestId: z.string().uuid(), action: z.enum(["accept", "reject"]) })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { assertOwner, getAdminClient } = await import("./admin.server");
    await assertOwner(context.supabase, context.userId);
    const admin = await getAdminClient();

    const { data: req, error: readError } = await admin
      .from("ban_requests")
      .select("target_user_id, status, reason")
      .eq("id", data.requestId)
      .maybeSingle();
    if (readError) throw new Error(readError.message);
    if (!req || req.status !== "pending") throw new Error("Wniosek został już rozpatrzony.");

    const { error } = await admin
      .from("ban_requests")
      .update({ status: data.action === "accept" ? "accepted" : "rejected" })
      .eq("id", data.requestId);
    if (error) throw new Error(error.message);

    if (data.action === "accept") {
      const { applyBan } = await import("./admin.server");
      await applyBan(req.target_user_id, true, req.reason, null);
    }
    return { ok: true };
  });
