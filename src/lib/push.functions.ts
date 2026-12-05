import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const savePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ endpoint: z.string().url().startsWith("https://").max(1000) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("push_subscriptions").upsert({ endpoint: data.endpoint, user_id: context.userId }, { onConflict: "endpoint" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Called after the signed-in user creates something; notifies the people it concerns, once per row. */
export const notifyPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ kind: z.enum(["message", "comment", "place", "report", "photo"]), id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { pushToUsers } = await import("./push.server");
    const since = new Date(Date.now() - 10 * 60_000).toISOString();
    let targets: string[] = [];
    let rowId = data.id;
    if (data.kind === "message") {
      const { data: m } = await db.from("messages").select("recipient_id").eq("id", data.id).eq("sender_id", context.userId).gte("created_at", since).maybeSingle();
      if (m) targets = [m.recipient_id];
    } else if (data.kind === "comment") {
      const { data: c } = await db.from("comments").select("place_id").eq("id", data.id).eq("author_id", context.userId).gte("created_at", since).maybeSingle();
      if (c) {
        const { data: p } = await db.from("places").select("author_id").eq("id", c.place_id).maybeSingle();
        if (p && p.author_id !== context.userId) targets = [p.author_id];
      }
    } else if (data.kind === "photo") {
      const { data: ph } = await db.from("place_photos").select("id").eq("place_id", data.id).eq("uploaded_by", context.userId).gte("created_at", since).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (ph) {
        const { data: f } = await db.from("follows").select("follower_id").eq("following_id", context.userId);
        targets = (f ?? []).map((r) => r.follower_id);
        rowId = ph.id;
      }
    } else {
      const table = data.kind === "place" ? "places" : "support_reports";
      const { data: r } = await db.from(table).select("id").eq("id", data.id).eq("author_id", context.userId).gte("created_at", since).maybeSingle();
      if (r) {
        const { data: staff } = await db.from("user_roles").select("user_id").in("role", ["admin", "owner"]);
        targets = [...new Set((staff ?? []).map((s) => s.user_id))].filter((u) => u !== context.userId);
      }
    }
    if (!targets.length) return { ok: true };
    const { error } = await db.from("push_log").insert({ kind: data.kind, row_id: rowId });
    if (error) return { ok: true }; // already sent
    await pushToUsers(targets);
    return { ok: true };
  });
