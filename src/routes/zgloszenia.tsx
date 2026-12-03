import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Send } from "lucide-react";
import { PageShell, SignInPrompt } from "@/components/SignInPrompt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useMe } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { formatDateTime } from "@/lib/urbex";
import { usePushNotify } from "@/hooks/usePush";

export const Route = createFileRoute("/zgloszenia")({
  head: () => ({ meta: [{ title: "Błędy i pytania – NullZone" }, { name: "description", content: "Zgłoś błąd lub zadaj pytanie zespołowi NullZone." }, { property: "og:title", content: "Błędy i pytania – NullZone" }, { property: "og:description", content: "Kontakt z moderatorami oraz odpowiedzi na Twoje zgłoszenia." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Reports,
});
function Reports() {
  const me = useMe(); const qc = useQueryClient(); const [kind, setKind] = useState("bug"); const [subject, setSubject] = useState(""); const [body, setBody] = useState(""); const [path, setPath] = useState(""); const [busy, setBusy] = useState(false);
  const pushNotify = usePushNotify();
  const q = useQuery({ queryKey: ["reports", "mine", me.userId], enabled: !!me.userId, queryFn: async () => { if (!me.userId) return []; const { data, error } = await supabase.from("support_reports").select("*").eq("author_id", me.userId).order("created_at", { ascending: false }); if (error) throw error; return data ?? []; } });
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (!me.userId) return; setBusy(true);
    try { const { data: rep, error } = await supabase.from("support_reports").insert({ author_id: me.userId, kind, subject: subject.trim(), body: body.trim(), page_path: path.trim() || null }).select("id").single(); if (error) throw error; pushNotify("report", rep.id); setSubject(""); setBody(""); setPath(""); await qc.invalidateQueries({ queryKey: ["reports"] }); toast.success("Zgłoszenie wysłane do panelu"); }
    catch { toast.error("Nie udało się wysłać zgłoszenia. Spróbuj ponownie."); } finally { setBusy(false); }
  }
  return <PageShell><h1 className="stencil mb-6 text-3xl">Błędy i pytania</h1>{me.loading ? <p>Ładowanie…</p> : !me.userId ? <SignInPrompt text="Zaloguj się, aby wysłać zgłoszenie i otrzymać odpowiedź." /> : <><form className="space-y-4" onSubmit={submit}><div className="space-y-2"><Label htmlFor="report-kind">Rodzaj zgłoszenia</Label><select id="report-kind" className="h-11 w-full rounded-md border border-input bg-background px-3" value={kind} onChange={(e) => setKind(e.target.value)}><option value="bug">Błąd</option><option value="question">Pytanie</option></select></div><div className="space-y-2"><Label htmlFor="report-subject">Temat</Label><Input id="report-subject" required minLength={3} maxLength={120} value={subject} onChange={(e) => setSubject(e.target.value)} /></div><div className="space-y-2"><Label htmlFor="report-body">Opis</Label><Textarea id="report-body" required minLength={3} maxLength={4000} rows={5} value={body} onChange={(e) => setBody(e.target.value)} /></div><div className="space-y-2"><Label htmlFor="report-path">Strona, której dotyczy zgłoszenie (opcjonalnie)</Label><Input id="report-path" maxLength={300} placeholder="np. /miejsca" value={path} onChange={(e) => setPath(e.target.value)} /></div><Button type="submit" disabled={busy || subject.trim().length < 3 || body.trim().length < 3}><Send />{busy ? "Wysyłanie…" : "Wyślij zgłoszenie"}</Button></form><section className="mt-8 space-y-4 border-t border-border pt-6"><h2 className="stencil text-xl">Moje zgłoszenia</h2>{q.isError ? <p className="text-destructive">Nie udało się wczytać zgłoszeń.</p> : !q.data?.length ? <p className="text-muted-foreground">Brak zgłoszeń.</p> : null}{q.data?.map((r) => <article key={r.id} className="panel space-y-2 p-4"><h3 className="break-words text-lg">{r.subject}</h3><p className="text-xs text-muted-foreground">{formatDateTime(r.created_at)} · {r.status === "open" ? "Otwarte" : "Rozwiązane"}</p><p className="whitespace-pre-wrap break-words text-sm">{r.body}</p>{r.response ? <div className="border-l-2 border-primary pl-3"><p className="text-xs text-primary">Odpowiedź zespołu</p><p className="whitespace-pre-wrap break-words text-sm">{r.response}</p></div> : <p className="text-xs text-muted-foreground">Oczekuje na odpowiedź</p>}</article>)}</section></>}</PageShell>;
}