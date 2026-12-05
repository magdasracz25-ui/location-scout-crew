import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Camera } from "lucide-react";
import { useMe } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SignInPrompt } from "@/components/SignInPrompt";
import { uploadPlacePhotos } from "@/lib/data";
import { usePushNotify } from "@/hooks/usePush";

export function PhotoUpload({ placeId }: { placeId: string }) {
  const me = useMe(); const qc = useQueryClient(); const [files, setFiles] = useState<File[]>([]); const [busy, setBusy] = useState(false); const [reset, setReset] = useState(0); const pushNotify = usePushNotify();
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (!me.userId || !files.length) return;
    setBusy(true);
    try { await uploadPlacePhotos(placeId, me.userId, files); pushNotify("photo", placeId); setFiles([]); setReset((v) => v + 1); await qc.invalidateQueries({ queryKey: ["place", placeId] }); qc.invalidateQueries({ queryKey: ["profile"] }); qc.invalidateQueries({ queryKey: ["leaderboard"] }); toast.success("Zdjęcia dodane"); }
    catch (err) { qc.invalidateQueries({ queryKey: ["place", placeId] }); toast.error(err instanceof Error ? err.message : "Nie udało się dodać zdjęć"); }
    finally { setBusy(false); }
  }
  if (me.loading) return null;
  if (!me.userId) return <SignInPrompt text="Zaloguj się, aby dodać zdjęcia miejsca." />;
  if (me.profile?.banned) return null;
  return <form className="space-y-3 border-t border-border pt-5" onSubmit={submit}><Label htmlFor="community-photos">Dodaj zdjęcia miejsca</Label><Input key={reset} id="community-photos" type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={(e) => setFiles(Array.from(e.target.files ?? []))} /><Button type="submit" disabled={busy || !files.length}><Camera />{busy ? "Wysyłanie…" : `Dodaj zdjęcia${files.length ? ` (${files.length})` : ""}`}</Button></form>;
}