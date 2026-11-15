import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { fetchProfiles } from "@/lib/data";
import { formatDateTime } from "@/lib/urbex";

export function ReportInbox() {
  const qc = useQueryClient(); const [answers, setAnswers] = useState<Record<string, string>>({}); const [busy, setBusy] = useState<string | null>(null);
  const q = useQuery({ queryKey: ["reports", "staff"], queryFn: async () => {
    const { data, error } = await supabase.from("support_reports").select("*").order("created_at", { ascending: false });
    if (error) throw error; return { rows: data ?? [], people: await fetchProfiles((data ?? []).map((r) => r.author_id)) };
  } });
  async function save(id: string, response: string, status: "open" | "resolved") {
    setBusy(id);
    try { const { error } = await supabase.from("support_reports").update({ response, status }).eq("id", id); if (error) throw error; await qc.invalidateQueries({ queryKey: ["reports"] }); toast.success("Zgłoszenie zaktualizowane"); }
    catch { toast.error("Nie udało się zapisać odpowiedzi"); } finally { setBusy(null); }
  }
  return <div className="space-y-4">{q.isLoading ? <p>Ładowanie zgłoszeń…</p> : q.isError ? <p className="text-destructive">Nie udało się wczytać zgłoszeń.</p> : !q.data?.rows.length ? <p className="text-muted-foreground">Brak zgłoszeń.</p> : null}{q.data?.rows.map((r) => <article key={r.id} className="panel space-y-3 p-4"><div className="flex flex-wrap items-center gap-2"><h2 className="break-words text-xl">{r.subject}</h2><span className={r.status === "resolved" ? "text-sm text-success" : "text-sm text-warning"}>{r.status === "resolved" ? "Rozwiązane" : "Otwarte"} · {r.kind === "bug" ? "Błąd" : "Pytanie"}</span></div><p className="text-xs text-muted-foreground"><Link to="/profil/$id" params={{ id: r.author_id }} className="text-primary">{q.data.people[r.author_id]?.username ?? "Użytkownik"}</Link> · {formatDateTime(r.created_at)}{r.page_path ? ` · ${r.page_path}` : ""}</p><p className="whitespace-pre-wrap break-words text-sm">{r.body}</p><Label htmlFor={`answer-${r.id}`}>Odpowiedź</Label><Textarea id={`answer-${r.id}`} maxLength={4000} value={answers[r.id] ?? r.response} onChange={(e) => setAnswers((a) => ({ ...a, [r.id]: e.target.value }))} /><div className="flex flex-wrap gap-2"><Button disabled={busy === r.id} onClick={() => save(r.id, answers[r.id] ?? r.response, r.status as "open" | "resolved")}>Zapisz odpowiedź</Button><Button variant="outline" disabled={busy === r.id} onClick={() => save(r.id, answers[r.id] ?? r.response, r.status === "open" ? "resolved" : "open")}>{r.status === "open" ? "Oznacz jako rozwiązane" : "Otwórz ponownie"}</Button></div></article>)}</div>;
}