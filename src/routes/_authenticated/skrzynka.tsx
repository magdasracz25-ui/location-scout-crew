import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { PageShell } from "@/components/SignInPrompt";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useMe } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { fetchProfiles } from "@/lib/data";
import { formatDateTime } from "@/lib/urbex";
import { usePushNotify } from "@/hooks/usePush";

export const Route = createFileRoute("/_authenticated/skrzynka")({
  head: () => ({
    meta: [
      { title: "Skrzynka wiadomości – NullZone" },
      { name: "description", content: "Twoje wiadomości od innych eksploratorów." },
      { property: "og:title", content: "Skrzynka wiadomości – NullZone" },
      { property: "og:description", content: "Wiadomości użytkowników NullZone." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Inbox,
});

function Inbox() {
  const { userId } = useMe();
  const pushNotify = usePushNotify();
  const queryClient = useQueryClient();
  const [active, setActive] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const msgs = useQuery({
    queryKey: ["messages", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from("messages").select("*").order("created_at", { ascending: true }).limit(1000);
      if (error) throw new Error(error.message);
      const rows = data ?? [];
      const people = await fetchProfiles(rows.flatMap((m) => [m.sender_id, m.recipient_id]));
      return { rows, people };
    },
  });

  const rows = msgs.data?.rows ?? [];
  const convos = new Map<string, { last: (typeof rows)[number]; unread: number }>();
  for (const m of rows) {
    const other = m.sender_id === userId ? m.recipient_id : m.sender_id;
    const c = convos.get(other) ?? { last: m, unread: 0 };
    c.last = m;
    if (m.recipient_id === userId && !m.read) c.unread += 1;
    convos.set(other, c);
  }
  const list = [...convos.entries()].sort((a, b) => b[1].last.created_at.localeCompare(a[1].last.created_at));
  const current = active ?? list[0]?.[0] ?? null;
  const thread = rows.filter((m) => (m.sender_id === current && m.recipient_id === userId) || (m.sender_id === userId && m.recipient_id === current));
  const unreadIds = thread.filter((m) => m.recipient_id === userId && !m.read).map((m) => m.id).join(",");

  useEffect(() => {
    if (!unreadIds) return undefined;
    supabase.from("messages").update({ read: true }).in("id", unreadIds.split(",")).then(() => {
      queryClient.invalidateQueries({ queryKey: ["messages"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    });
  }, [unreadIds, queryClient]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [thread.length, current]);

  async function send() {
    if (!userId || !current || !body.trim() || sending) return;
    setSending(true);
    const { data: sentMsg, error } = await supabase.from("messages").insert({ sender_id: userId, recipient_id: current, body: body.trim() }).select("id").single();
    setSending(false);
    if (error) { toast.error(error.message); return; }
    pushNotify("message", sentMsg?.id);
    setBody("");
    msgs.refetch();
  }

  const name = (id: string) => msgs.data?.people[id]?.username ?? "użytkownik";

  return (
    <PageShell>
      <h1 className="stencil mb-4 text-3xl">Czat</h1>
      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground">Brak rozmów. Wejdź na czyjś profil i napisz wiadomość, żeby zacząć czat.</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-[240px_minmax(0,1fr)]">
          <div className="panel flex gap-1 overflow-x-auto p-2 md:flex-col md:overflow-visible">
            {list.map(([other, c]) => (
              <button key={other} type="button" onClick={() => setActive(other)} className={`min-w-0 shrink-0 rounded-sm px-3 py-2 text-left text-sm md:shrink ${other === current ? "bg-secondary" : "hover:bg-secondary/60"}`}>
                <span className="block truncate font-semibold">{name(other)}{c.unread ? <span className="ml-1 rounded-full bg-destructive px-1.5 text-xs text-destructive-foreground">+{c.unread}</span> : null}</span>
                <span className="block max-w-[180px] truncate text-xs text-muted-foreground">{c.last.body}</span>
              </button>
            ))}
          </div>
          {current ? (
            <div className="panel flex min-h-[60dvh] min-w-0 flex-col">
              <div className="border-b border-border p-3 text-sm">
                Rozmowa z <Link to="/profil/$id" params={{ id: current }} className="font-semibold text-primary">{name(current)}</Link>
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto p-3" style={{ maxHeight: "60dvh" }}>
                {thread.map((m) => {
                  const mine = m.sender_id === userId;
                  return (
                    <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[80%] rounded-md px-3 py-2 text-sm ${mine ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>
                        <p className="whitespace-pre-wrap break-words">{m.body}</p>
                        <p className="mt-1 text-[10px] opacity-70">{formatDateTime(m.created_at)}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>
              <form className="flex gap-2 border-t border-border p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
                <Textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} rows={1} placeholder="Napisz wiadomość…" className="min-h-10 flex-1"
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
                <Button type="submit" disabled={sending || !body.trim()}>Wyślij</Button>
              </form>
            </div>
          ) : null}
        </div>
      )}
    </PageShell>
  );
}
