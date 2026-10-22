import { supabase } from "@/integrations/supabase/client";

export type MiniProfile = { id: string; username: string; avatar_url: string | null };

export async function fetchProfiles(ids: string[]): Promise<Record<string, MiniProfile>> {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (!unique.length) return {};
  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, avatar_url")
    .in("id", unique);
  if (error) throw new Error(error.message);
  return Object.fromEntries((data ?? []).map((p) => [p.id, p]));
}

export function fileExt(file: File) {
  const fromName = file.name.split(".").pop()?.toLowerCase();
  if (fromName && fromName.length <= 5) return fromName;
  return file.type.split("/")[1] ?? "jpg";
}

export async function uploadPlacePhotos(placeId: string, userId: string, files: File[]) {
  let uploaded = 0;
  for (const file of files) {
    const path = `${userId}/${placeId}/${crypto.randomUUID()}.${fileExt(file)}`;
    const { error: upErr } = await supabase.storage
      .from("urbex")
      .upload(path, file, { contentType: file.type || "image/jpeg" });
    if (upErr) throw new Error(upErr.message);
    const { error } = await supabase
      .from("place_photos")
      .insert({ place_id: placeId, uploaded_by: userId, path });
    if (error) throw new Error(error.message);
    uploaded += 1;
  }
  return uploaded;
}
