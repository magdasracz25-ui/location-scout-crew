import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/useAuth";

/** Unread counts for tab badges; shows a phone/browser notification when a count grows. */
export function useNotifications() {
  const { userId, isStaff } = useMe();
  const q = useQuery({
    queryKey: ["notifications", userId, isStaff],
    enabled: !!userId,
    refetchInterval: 30_000,
    queryFn: async () => {
      const head = { count: "exact" as const, head: true };
      const [m, p, r] = await Promise.all([
        supabase.from("messages").select("id", head).eq("recipient_id", userId!).eq("read", false),
        isStaff ? supabase.from("places").select("id", head).eq("status", "pending") : Promise.resolve({ count: 0 }),
        isStaff ? supabase.from("support_reports").select("id", head).eq("status", "open") : Promise.resolve({ count: 0 }),
      ]);
      return { inbox: m.count ?? 0, panel: (p.count ?? 0) + (r.count ?? 0) };
    },
  });
  const data = q.data ?? { inbox: 0, panel: 0 };
  const prev = useRef<typeof data | null>(null);
  useEffect(() => {
    const before = prev.current; prev.current = data;
    if (!before || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    if (data.inbox > before.inbox) new Notification("NullZone", { body: `Nowe wiadomości: +${data.inbox - before.inbox}`, icon: "/icons/icon-192.png" });
    if (data.panel > before.panel) new Notification("NullZone", { body: `Nowe sprawy w panelu: +${data.panel - before.panel}`, icon: "/icons/icon-192.png" });
  }, [data.inbox, data.panel]);
  return data;
}

export function CountBadge({ n }: { n: number }) {
  if (!n) return null;
  return <span className="ml-1 rounded-full bg-destructive px-1.5 text-xs font-bold leading-5 text-destructive-foreground">+{n > 99 ? 99 : n}</span>;
}
