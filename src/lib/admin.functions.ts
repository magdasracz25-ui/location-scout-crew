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

export const ensureOwner = createServerFn({ method: "POST" }).handler(async () => {
  const { ensureOwnerAccount } = await import("./admin.server");
  return ensureOwnerAccount();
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
    z.object({ userId: z.string().uuid(), banned: z.boolean() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { assertOwner, getAdminClient } = await import("./admin.server");
    await assertOwner(context.supabase, context.userId);
    const admin = await getAdminClient();
    const { error } = await admin.from("profiles").update({ banned: data.banned }).eq("id", data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
