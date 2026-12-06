import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { badgeSchema } from "@/lib/community-rules";

export const createBadge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => badgeSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { assertOwner, getAdminClient } = await import("./admin.server");
    await assertOwner(context.supabase, context.userId);
    const admin = await getAdminClient();
    const { data: badge, error } = await admin.from("badges").insert(data).select("id").single();
    if (error) throw new Error(error.code === "23505" ? "Odznaka o tej nazwie już istnieje." : error.message);
    return badge;
  });

export const setUserRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        userId: z.string().uuid(),
        role: z.enum(["admin", "user"]),
        action: z.enum(["grant", "revoke"]),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { assertOwner, getAdminClient } = await import("./admin.server");
    await assertOwner(context.supabase, context.userId);
    const admin = await getAdminClient();

    if (data.action === "grant") {
      const { error } = await admin
        .from("user_roles")
        .upsert({ user_id: data.userId, role: data.role }, { onConflict: "user_id,role" });
      if (error) throw new Error(error.message);
    } else {
      const { error } = await admin
        .from("user_roles")
        .delete()
        .eq("user_id", data.userId)
        .eq("role", data.role);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const setUserBadge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        userId: z.string().uuid(),
        badgeId: z.string().uuid(),
        action: z.enum(["grant", "revoke"]),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { assertOwner, getAdminClient } = await import("./admin.server");
    await assertOwner(context.supabase, context.userId);
    const admin = await getAdminClient();

    if (data.action === "grant") {
      const { error } = await admin.from("user_badges").upsert(
        { user_id: data.userId, badge_id: data.badgeId, awarded_by: context.userId },
        { onConflict: "user_id,badge_id" },
      );
      if (error) throw new Error(error.message);
    } else {
      const { error } = await admin
        .from("user_badges")
        .delete()
        .eq("user_id", data.userId)
        .eq("badge_id", data.badgeId);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const setUserBanned = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({
      userId: z.string().uuid(),
      banned: z.boolean(),
      reason: z.string().trim().max(500).optional(),
      durationMinutes: z.number().int().positive().max(5_256_000).nullable().optional(),
    }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { assertOwner, applyBan } = await import("./admin.server");
    await assertOwner(context.supabase, context.userId);
    if (data.userId === context.userId) throw new Error("Nie możesz zbanować siebie.");
    await applyBan(data.userId, data.banned, data.reason || null, data.durationMinutes ?? null);
    return { ok: true };
  });

export const deleteUserAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ userId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { assertOwner, getAdminClient } = await import("./admin.server");
    await assertOwner(context.supabase, context.userId);
    if (data.userId === context.userId) throw new Error("Nie możesz usunąć własnego konta.");
    const admin = await getAdminClient();
    const { data: isOwner } = await admin.from("user_roles").select("id").eq("user_id", data.userId).eq("role", "owner").maybeSingle();
    if (isOwner) throw new Error("Nie można usunąć konta właściciela.");
    const { error } = await admin.auth.admin.deleteUser(data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Public: returns ban reason for a login e-mail only when that account is actively banned. */
export const getBanInfo = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ email: z.string().trim().email().max(320) }).parse(data))
  .handler(async ({ data }) => {
    const { getAdminClient } = await import("./admin.server");
    const admin = await getAdminClient();
    const email = data.email.toLowerCase();
    for (let page = 1; page <= 20; page++) {
      const { data: list, error } = await admin.auth.admin.listUsers({ page, perPage: 500 });
      if (error) return null;
      const user = list.users.find((u) => u.email?.toLowerCase() === email);
      if (user) {
        const { data: p } = await admin.from("profiles").select("banned, ban_reason, banned_until").eq("id", user.id).maybeSingle();
        if (!p?.banned || (p.banned_until && new Date(p.banned_until).getTime() <= Date.now())) return null;
        return { reason: p.ban_reason, until: p.banned_until };
      }
      if (list.users.length < 500) break;
    }
    return null;
  });

export const setUserBonus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({
      userId: z.string().uuid(),
      bonusPoints: z.number().int().min(-1000000).max(1000000),
      bonusFollowers: z.number().int().min(0).max(10000000),
    }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { assertOwner, getAdminClient } = await import("./admin.server");
    await assertOwner(context.supabase, context.userId);
    const admin = await getAdminClient();
    const { error } = await admin
      .from("profiles")
      .update({ bonus_points: data.bonusPoints, bonus_followers: data.bonusFollowers })
      .eq("id", data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
