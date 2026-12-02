import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export const getCatalogue = createServerFn({ method: "GET" }).handler(async () => {
  const key = process.env['SUPABASE_PUBLISHABLE_KEY']!;
  const db = createClient<Database>(process.env['SUPABASE_URL']!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
  const { data, error } = await db.from("places").select("id,title,city,province,place_type,dangers,created_at").eq("status", "approved").order("created_at", { ascending: false });
  if (error) throw new Error("Nie udało się wczytać miejsc.");
  const places = data ?? [];
  const covers: Record<string, string> = {};
  if (places.length) {
    const { data: photos } = await db.from("place_photos").select("place_id,path,created_at").in("place_id", places.map((p) => p.id)).order("created_at", { ascending: true });
    for (const ph of photos ?? []) if (!covers[ph.place_id]) covers[ph.place_id] = ph.path;
  }
  return places.map((p) => ({ ...p, cover: covers[p.id] ?? null }));
});