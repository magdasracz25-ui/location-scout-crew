import { supabase } from "@/integrations/supabase/client";

export type MiniProfile = { id: string; username: string; avatar_url: string | null };

export function profileMediaUrl(path: string | null | undefined) {
  if (!path) return undefined;
  return path.startsWith("https://") ? path : `/api/public/profile-media/${path}`;
}

export async function uploadProfileMedia(userId: string, kind: "avatar" | "banner", file: File) {
  const extensions: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
  const extension = extensions[file.type];
  if (!extension || file.size > 5 * 1024 * 1024) throw new Error("Wybierz zdjęcie JPG, PNG lub WebP do 5 MB.");
  const image = await createImageBitmap(file);
  image.close();
  const path = `${userId}/${kind}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from("profile-media").upload(path, file, { contentType: file.type });
  if (error) throw new Error(error.message);
  return path;
}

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
  for (const file of files) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 15 * 1024 * 1024) throw new Error("Wybierz zdjęcia JPG, PNG lub WebP do 15 MB.");
    const bitmap = await createImageBitmap(file);
    bitmap.close();
  }
  let uploaded = 0;
  for (const original of files) {
    const file = await watermark(original);
    const path = `${userId}/${placeId}/${crypto.randomUUID()}.${fileExt(file)}`;
    const { error: upErr } = await supabase.storage
      .from("urbex")
      .upload(path, file, { contentType: file.type || "image/jpeg" });
    if (upErr) throw new Error(upErr.message);
    const { error } = await supabase
      .from("place_photos")
      .insert({ place_id: placeId, uploaded_by: userId, path });
    if (error) {
      await supabase.storage.from("urbex").remove([path]);
      throw new Error(error.message);
    }
    uploaded += 1;
  }
  return uploaded;
}

/** Draws a semi-transparent "NULLZONE" mark at a random spot of the photo. */
export async function watermark(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width; canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) { bitmap.close(); return file; }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const size = Math.max(24, Math.round(canvas.width * 0.08));
  ctx.font = `700 ${size}px Oswald, Impact, sans-serif`;
  const textW = ctx.measureText("NULLZONE").width;
  const x = Math.random() * Math.max(0, canvas.width - textW) + textW / 2;
  const y = Math.random() * Math.max(0, canvas.height - size * 1.4) + size * 0.7;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(((Math.random() - 0.5) * 30 * Math.PI) / 180);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = Math.max(1, size / 18);
  ctx.strokeStyle = "rgb(0,0,0)";
  ctx.strokeText("NULLZONE", 0, 0);
  ctx.fillStyle = "rgb(255,255,255)";
  ctx.fillText("NULLZONE", 0, 0);
  ctx.restore();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9));
  if (!blob) return file;
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
}
