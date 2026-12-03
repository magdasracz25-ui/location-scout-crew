import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Star, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { SignInPrompt } from "@/components/SignInPrompt";
import { useMe } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { fetchProfiles } from "@/lib/data";
import { ratingSchema } from "@/lib/community-rules";
import { formatDateTime } from "@/lib/urbex";
import { usePushNotify } from "@/hooks/usePush";

export function PlaceCommunity({ placeId }: { placeId: string }) {
  const me = useMe();
  const pushNotify = usePushNotify();
  const qc = useQueryClient();
  const [body, setBody] = useState("");
  const [danger, setDanger] = useState(false);
  const [visited, setVisited] = useState(false);
  const [busy, setBusy] = useState(false);
  const q = useQuery({ queryKey: ["community", placeId], queryFn: async () => {
    const [{ data: comments, error }, { data: ratings, error: ratingError }] = await Promise.all([
      supabase.from("comments").select("*").eq("place_id", placeId).order("created_at", { ascending: false }),
      supabase.from("place_ratings").select("rating,user_id").eq("place_id", placeId),
    ]);
    if (error || ratingError) throw new Error(error?.message ?? ratingError?.message);
    return { comments: comments ?? [], ratings: ratings ?? [], people: await fetchProfiles((comments ?? []).map((c) => c.author_id)) };
  } });
  const ratings = q.data?.ratings ?? [];
  const mine = ratings.find((r) => r.user_id === me.userId)?.rating ?? 0;
  const average = ratings.length ? (ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length).toFixed(1) : "—";
  async function refresh() {
    await qc.invalidateQueries({ queryKey: ["community", placeId] });
    qc.invalidateQueries({ queryKey: ["leaderboard"] });
    qc.invalidateQueries({ queryKey: ["profile"] });
  }
  async function rate(rating: number) {
    if (!me.userId) return;
    setBusy(true);
    try {
      const { error } = await supabase.from("place_ratings").upsert({ place_id: placeId, user_id: me.userId, rating: ratingSchema.parse(rating) }, { onConflict: "place_id,user_id" });
      if (error) throw error;
      await refresh(); toast.success("Ocena zapisana");
    } catch (err) { toast.error(err instanceof Error ? err.message : "Błąd zapisu oceny"); }
    finally { setBusy(false); }
  }
  async function comment(e: React.FormEvent) {
    e.preventDefault();
    if (!me.userId || !body.trim()) return;
    setBusy(true);
    try {
      const { data: added, error } = await supabase.from("comments").insert({ place_id: placeId, author_id: me.userId, body: body.trim(), is_danger: danger, visited }).select("id").single();
      if (error) throw error;
      pushNotify("comment", added.id);
      setBody(""); setDanger(false); setVisited(false);
      await refresh(); toast.success("Komentarz dodany · +10 pkt");
    } catch (err) { toast.error(err instanceof Error ? err.message : "Błąd dodawania komentarza"); }
    finally { setBusy(false); }
  }
  async function remove(id: string) {
    if (!window.confirm("Usunąć komentarz?")) return;
    const { error } = await supabase.from("comments").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    await refresh();
  }
  return <div className="space-y-8 border-t border-border pt-6">
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-3"><h2 className="stencil text-xl">Ocena miejsca</h2><span className="text-primary">{average} / 10</span><span className="text-sm text-muted-foreground">{ratings.length} ocen</span></div>
      {me.userId ? <><div className="grid max-w-md grid-cols-10 gap-1" role="group" aria-label="Ocena od 1 do 10 gwiazdek">{Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <Button key={n} variant="ghost" size="icon" className="h-9 w-full min-w-0" aria-label={`${n} ${n === 1 ? "gwiazdka" : "gwiazdek"}`} aria-pressed={mine === n} title={`${n}/10`} disabled={busy || me.profile?.banned} onClick={() => rate(n)}><Star className={`h-5 w-5 ${n <= mine ? "fill-current text-gold" : "text-muted-foreground"}`} /></Button>)}</div><p className="text-sm text-muted-foreground">Twoja ocena: {mine || "—"} / 10</p></> : <SignInPrompt text="Zaloguj się, aby ocenić miejsce i dodać komentarz." />}
    </section>
    <section className="space-y-4">
      <h2 className="stencil text-xl">Komentarze ({q.data?.comments.length ?? 0})</h2>
      {me.userId && !me.profile?.banned ? <form onSubmit={comment} className="space-y-3"><Label htmlFor="place-comment">Twój komentarz</Label><Textarea id="place-comment" required maxLength={3000} value={body} onChange={(e) => setBody(e.target.value)} /><div className="flex flex-wrap gap-4"><Label className="flex items-center gap-2"><Checkbox checked={danger} onCheckedChange={(v) => setDanger(v === true)} />Zgłaszam zagrożenie</Label><Label className="flex items-center gap-2"><Checkbox checked={visited} onCheckedChange={(v) => setVisited(v === true)} />Byłem tutaj</Label></div><Button type="submit" disabled={busy || !body.trim()}><Send className="h-4 w-4" />Dodaj komentarz</Button></form> : null}
      {q.isError ? <p className="text-destructive">Nie udało się wczytać ocen i komentarzy.</p> : null}
      {q.data?.comments.map((c) => <article key={c.id} className="space-y-2 border-b border-border py-4"><div className="flex flex-wrap items-center gap-2"><Link to="/profil/$id" params={{ id: c.author_id }} className="font-semibold text-primary">{q.data.people[c.author_id]?.username ?? "Eksplorator"}</Link><time className="text-xs text-muted-foreground">{formatDateTime(c.created_at)}</time>{c.visited ? <span className="text-xs text-muted-foreground">Był tutaj</span> : null}{c.is_danger ? <span className={c.danger_cancelled ? "text-xs text-muted-foreground" : "text-xs text-destructive"}>{c.danger_cancelled ? "Zagrożenie anulowane" : "Zagrożenie"}</span> : null}{me.isStaff || me.userId === c.author_id ? <Button size="icon" variant="ghost" className="ml-auto h-8 w-8" title="Usuń komentarz" aria-label="Usuń komentarz" onClick={() => remove(c.id)}><Trash2 className="h-4 w-4" /></Button> : null}</div><p className="whitespace-pre-wrap break-words text-sm">{c.body}</p></article>)}
    </section>
  </div>;
}