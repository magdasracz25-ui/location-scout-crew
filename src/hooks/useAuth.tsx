import { useQuery } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { isBanActive } from "@/lib/urbex";

export type Role = "owner" | "admin" | "user";

export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setLoading(false);
    });
    supabase.auth.getSession().then(({ data: current }) => {
      setSession(current.session);
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return { session, loading, userId: session?.user.id ?? null };
}

export function useMe() {
  const { session, loading, userId } = useSession();

  const profile = useQuery({
    queryKey: ["me", userId],
    enabled: !!userId,
    queryFn: async () => {
      const [{ data: prof }, { data: roles }, { data: unread }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId!).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", userId!),
        supabase
          .from("messages")
          .select("id", { count: "exact", head: true })
          .eq("recipient_id", userId!)
          .eq("read", false),
      ]);
      return {
        profile: prof,
        roles: (roles ?? []).map((r) => r.role as Role),
        unread: unread ?? 0,
      };
    },
  });

  const prof = profile.data?.profile;
  useEffect(() => {
    if (!prof || !isBanActive(prof)) return;
    sessionStorage.setItem("urbex-ban", JSON.stringify({ reason: prof.ban_reason, until: prof.banned_until }));
    supabase.auth.signOut().then(() => { window.location.href = "/auth"; });
  }, [prof]);

  const roles = profile.data?.roles ?? [];
  return {
    session,
    userId,
    loading: loading || (!!userId && profile.isLoading),
    profile: profile.data?.profile ?? null,
    roles,
    isOwner: roles.includes("owner"),
    isStaff: roles.includes("owner") || roles.includes("admin"),
    refetch: profile.refetch,
  };
}

export function useUnreadCount(userId: string | null) {
  return useQuery({
    queryKey: ["unread", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { count } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("recipient_id", userId!)
        .eq("read", false);
      return count ?? 0;
    },
  });
}
