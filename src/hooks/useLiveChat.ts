import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";

/** Live private messages for the signed-in user + "last active" heartbeat. Mount once (Header). */
export function useLiveChat(userId: string | null | undefined) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId) return undefined;
    const refresh = () => {
      queryClient.invalidateQueries({ queryKey: ["messages"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    };
    const channel = supabase
      .channel(`pv-${userId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `recipient_id=eq.${userId}` }, (payload) => {
        refresh();
        const body = String((payload.new as { body?: string }).body ?? "");
        const onChat = typeof window !== "undefined" && window.location.pathname.startsWith("/skrzynka");
        if (!onChat) toast("Nowa wiadomość", { description: body.slice(0, 120) });
        if (typeof document !== "undefined" && document.hidden && typeof Notification !== "undefined" && Notification.permission === "granted") {
          new Notification("NullZone — nowa wiadomość", { body: body.slice(0, 120), icon: "/icons/icon-192.png" });
        }
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `sender_id=eq.${userId}` }, refresh)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId, queryClient]);

  useEffect(() => {
    if (!userId) return undefined;
    const beat = () => { supabase.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", userId).then(() => {}); };
    beat();
    const t = setInterval(beat, 120_000);
    return () => clearInterval(t);
  }, [userId]);
}
