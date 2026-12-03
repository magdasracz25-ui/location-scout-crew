import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { PageShell } from "@/components/SignInPrompt";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [body, setBody] = useState("");

  const msgs = useQuery({
    queryKey: ["messages", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      const rows = data ?? [];
      const people = await fetchProfiles(rows.flatMap((m) => [m.sender_id, m.recipient_id]));
      return { rows, people };
    },
  });

  const received = (msgs.data?.rows ?? []).filter((m) => m.recipient_id === userId);
  const sent = (msgs.data?.rows ?? []).filter((m) => m.sender_id === userId);
  const unreadIds = received.filter((m) => !m.read).map((m) => m.id).join(",");

  useEffect(() => {
    if (!unreadIds) return undefined;
    supabase
      .from("messages")
      .update({ read: true })
      .in("id", unreadIds.split(","))
      .then(() => { queryClient.invalidateQueries({ queryKey: ["me"] }); queryClient.invalidateQueries({ queryKey: ["notifications"] }); });
  }, [unreadIds, queryClient]);

  async function sendReply() {
    if (!userId || !replyTo || !body.trim()) return;
    const { data: sentMsg, error } = await supabase
      .from("messages")
      .insert({ sender_id: userId, recipient_id: replyTo, body: body.trim() })
      .select("id")
      .single();
    pushNotify("message", sentMsg?.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Wysłano");
    setBody("");
    setReplyTo(null);
    msgs.refetch();
  }

  const name = (id: string) => msgs.data?.people[id]?.username ?? "użytkownik";

  return (
    <PageShell>
      <h1 className="stencil mb-6 text-3xl">Skrzynka</h1>
      <Tabs defaultValue="in">
        <TabsList>
          <TabsTrigger value="in">Odebrane ({received.length})</TabsTrigger>
          <TabsTrigger value="out">Wysłane ({sent.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="in" className="space-y-3">
          {received.length === 0 ? (
            <p className="text-sm text-muted-foreground">Brak wiadomości.</p>
          ) : (
            received.map((m) => (
              <div key={m.id} className="panel space-y-2 p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    Od:{" "}
                    <Link to="/profil/$id" params={{ id: m.sender_id }} className="text-primary">
                      {name(m.sender_id)}
                    </Link>
                  </span>
                  <span>{formatDateTime(m.created_at)}</span>
                </div>
                <p className="whitespace-pre-wrap text-sm">{m.body}</p>
                {replyTo === m.sender_id ? (
                  <div className="space-y-2">
                    <Textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={sendReply}>Wyślij</Button>
                      <Button size="sm" variant="ghost" onClick={() => setReplyTo(null)}>Anuluj</Button>
                    </div>
                  </div>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => setReplyTo(m.sender_id)}>
                    Odpowiedz
                  </Button>
                )}
              </div>
            ))
          )}
        </TabsContent>
        <TabsContent value="out" className="space-y-3">
          {sent.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nic jeszcze nie wysłałeś.</p>
          ) : (
            sent.map((m) => (
              <div key={m.id} className="panel space-y-2 p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    Do:{" "}
                    <Link to="/profil/$id" params={{ id: m.recipient_id }} className="text-primary">
                      {name(m.recipient_id)}
                    </Link>
                  </span>
                  <span>{formatDateTime(m.created_at)}</span>
                </div>
                <p className="whitespace-pre-wrap text-sm">{m.body}</p>
              </div>
            ))
          )}
        </TabsContent>
      </Tabs>
    </PageShell>
  );
}
