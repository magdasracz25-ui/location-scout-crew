import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/profile-media/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const path = params._splat;
        if (!path || !/^[a-f0-9-]{36}\/(avatar|banner)\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(path)) {
          return new Response("Not found", { status: 404 });
        }
        const userId = path.split("/")[0];
        if (!userId) return new Response("Not found", { status: 404 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: profile } = await supabaseAdmin.from("profiles").select("avatar_url, banner_path").eq("id", userId).maybeSingle();
        if (!profile || (profile.avatar_url !== path && profile.banner_path !== path)) {
          return new Response("Not found", { status: 404 });
        }
        const { data, error } = await supabaseAdmin.storage.from("profile-media").download(path);
        if (error || !data || !["image/jpeg", "image/png", "image/webp"].includes(data.type)) {
          return new Response("Not found", { status: 404 });
        }
        return new Response(await data.arrayBuffer(), { headers: {
          "content-type": data.type,
          "x-content-type-options": "nosniff",
          "cache-control": "public, max-age=3600",
        } });
      },
    },
  },
});