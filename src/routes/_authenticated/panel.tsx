import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Check, X } from "lucide-react";

import { PageShell } from "@/components/SignInPrompt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMe } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { deleteUserAccount, setUserBanned, setUserRole } from "@/lib/admin.functions";
import { BanDialog } from "@/components/BanDialog";
import { isBanActive } from "@/lib/urbex";
import { createBanRequest, moderatePlace, resolveBanRequest } from "@/lib/panel.functions";
import { formatDateTime } from "@/lib/urbex";
import { ReportInbox } from "@/components/ReportInbox";
import { AdsManager, BonusManager } from "@/components/OwnerTools";

export const Route = createFileRoute("/_authenticated/panel")({
  head: () => ({
    meta: [
      { title: "Panel moderacji – NullZone" },
      { name: "description", content: "Panel moderatorów NullZone." },
      { property: "og:title", content: "Panel moderacji – NullZone" },
      { property: "og:description", content: "Zatwierdzanie miejsc i zgłoszeń." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PanelPage,
});

type ProfileRow = {
  id: string;
  username: string;
  banned: boolean;
  banned_until: string | null;
  created_at: string;
};

function PanelPage() {
  const { isStaff, isOwner, loading } = useMe();
  const queryClient = useQueryClient();
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [banReasons, setBanReasons] = useState<Record<string, string>>({});

  const pending = useQuery({
    queryKey: ["panel", "pending"],
    enabled: isStaff,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("places")
        .select("*")
        .eq("status", "pending")
        .order("created_at", { ascending: true });
      if (error) throw new Error(error.message);
      const rows = data ?? [];
      const authorIds = [...new Set(rows.map((p) => p.author_id))];
      const { data: authors } = authorIds.length
        ? await supabase.from("profiles").select("id, username").in("id", authorIds)
        : { data: [] };
      const names = Object.fromEntries((authors ?? []).map((a) => [a.id, a.username]));
      return { rows, names };
    },
  });

  const users = useQuery({
    queryKey: ["panel", "users"],
    enabled: isStaff,
    queryFn: async () => {
      const [{ data: profiles, error }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("id, username, banned, banned_until, created_at").order("created_at"),
        supabase.from("user_roles").select("user_id, role"),
      ]);
      if (error) throw new Error(error.message);
      const roleMap = new Map<string, string[]>();
      for (const r of roles ?? []) {
        roleMap.set(r.user_id, [...(roleMap.get(r.user_id) ?? []), r.role]);
      }
      return { profiles: (profiles ?? []) as ProfileRow[], roleMap };
    },
  });

  const banRequests = useQuery({
    queryKey: ["panel", "ban-requests"],
    enabled: isOwner,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ban_requests")
        .select("*")
        .eq("status", "pending")
        .order("created_at", { ascending: true });
      if (error) throw new Error(error.message);
      const rows = data ?? [];
      const ids = [...new Set(rows.flatMap((r) => [r.requested_by, r.target_user_id]))];
      const { data: people } = ids.length
        ? await supabase.from("profiles").select("id, username").in("id", ids)
        : { data: [] };
      const names = Object.fromEntries((people ?? []).map((p) => [p.id, p.username]));
      return { rows, names };
    },
  });

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ["panel"] });
  }

  async function moderate(placeId: string, action: "approve" | "reject") {
    try {
      await moderatePlace({
        data: { placeId, action, reason: rejectReasons[placeId]?.trim() || undefined },
      });
      toast.success(action === "approve" ? "Miejsce zatwierdzone" : "Miejsce odrzucone");
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Błąd");
    }
  }

  async function toggleAdmin(userId: string, hasAdmin: boolean) {
    try {
      await setUserRole({ data: { userId, role: "admin", action: hasAdmin ? "revoke" : "grant" } });
      toast.success(hasAdmin ? "Odebrano rolę admina" : "Nadano rolę admina");
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Błąd");
    }
  }

  async function removeAccount(userId: string, username: string) {
    if (!window.confirm(`Usunąć konto ${username}? Zostaną usunięte też jego miejsca, zdjęcia i komentarze.`)) return;
    try {
      await deleteUserAccount({ data: { userId } });
      toast.success("Konto usunięte");
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Błąd");
    }
  }

  async function unban(userId: string) {
    try {
      await setUserBanned({ data: { userId, banned: false } });
      toast.success("Odbanowano użytkownika");
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Błąd");
    }
  }

  async function sendBanRequest(userId: string) {
    const reason = banReasons[userId]?.trim();
    if (!reason || reason.length < 3) {
      toast.error("Podaj powód wniosku (min. 3 znaki)");
      return;
    }
    try {
      await createBanRequest({ data: { targetUserId: userId, reason } });
      toast.success("Wniosek o bana wysłany do właściciela");
      setBanReasons((s) => ({ ...s, [userId]: "" }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Błąd");
    }
  }

  async function resolveRequest(requestId: string, action: "accept" | "reject") {
    try {
      await resolveBanRequest({ data: { requestId, action } });
      toast.success(action === "accept" ? "Wniosek przyjęty – użytkownik zbanowany" : "Wniosek odrzucony");
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Błąd");
    }
  }

  if (loading) {
    return (
      <PageShell>
        <p className="text-muted-foreground">Ładowanie…</p>
      </PageShell>
    );
  }

  if (!isStaff) {
    return (
      <PageShell>
        <h1 className="stencil text-3xl">Panel</h1>
        <p className="mt-2 text-sm text-muted-foreground">Tylko moderatorzy mają dostęp do panelu.</p>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <h1 className="stencil mb-6 text-3xl">Panel moderacji</h1>
      <Tabs defaultValue="places">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1">
          <TabsTrigger value="places">Do zatwierdzenia ({pending.data?.rows.length ?? 0})</TabsTrigger>
          <TabsTrigger value="users">Użytkownicy</TabsTrigger>
          <TabsTrigger value="reports">Błędy i pytania</TabsTrigger>
          {isOwner ? (
            <TabsTrigger value="bans">Wnioski o bana ({banRequests.data?.rows.length ?? 0})</TabsTrigger>
          ) : null}
          {isOwner ? (
            <TabsTrigger value="bonus">Punkty i obserwujący</TabsTrigger>
          ) : null}
          {isOwner ? (
            <TabsTrigger value="ads">Reklamy</TabsTrigger>
          ) : null}
        </TabsList>

        <TabsContent value="reports" className="pt-4"><ReportInbox /></TabsContent>
        {isOwner ? <TabsContent value="bonus" className="pt-4"><BonusManager /></TabsContent> : null}
        {isOwner ? <TabsContent value="ads" className="pt-4"><AdsManager /></TabsContent> : null}
        <TabsContent value="places" className="space-y-3 pt-4">
          {pending.data?.rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Brak miejsc oczekujących na zatwierdzenie.</p>
          ) : null}
          {pending.data?.rows.map((place) => (
            <div key={place.id} className="panel space-y-2 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to="/miejsce/$id"
                  params={{ id: place.id }}
                  className="font-semibold text-primary hover:underline"
                >
                  {place.title}
                </Link>
                <span className="text-xs text-muted-foreground">
                  dodał {pending.data.names[place.author_id] ?? "użytkownik"} ·{" "}
                  {formatDateTime(place.created_at)}
                </span>
              </div>
              {place.description ? (
                <p className="line-clamp-2 text-sm text-muted-foreground">{place.description}</p>
              ) : null}
              {place.dangers.length ? (
                <p className="text-xs text-destructive">Zagrożenia: {place.dangers.join(", ")}</p>
              ) : null}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button size="sm" onClick={() => moderate(place.id, "approve")}>
                  <Check className="h-4 w-4" /> Zatwierdź
                </Button>
                <Input
                  placeholder="Powód odrzucenia (opcjonalnie)"
                  className="max-w-xs"
                  value={rejectReasons[place.id] ?? ""}
                  onChange={(e) => setRejectReasons((s) => ({ ...s, [place.id]: e.target.value }))}
                />
                <Button size="sm" variant="destructive" onClick={() => moderate(place.id, "reject")}>
                  <X className="h-4 w-4" /> Odrzuć
                </Button>
              </div>
            </div>
          ))}
        </TabsContent>

        <TabsContent value="users" className="space-y-3 pt-4">
          {users.data?.profiles.map((u) => {
            const roles = users.data.roleMap.get(u.id) ?? [];
            const hasAdmin = roles.includes("admin");
            const hasOwner = roles.includes("owner");
            return (
              <div key={u.id} className="panel flex flex-wrap items-center gap-2 p-4">
                <Link to="/profil/$id" params={{ id: u.id }} className="font-semibold text-primary hover:underline">
                  {u.username}
                </Link>
                <span className="text-xs text-muted-foreground">
                  {hasOwner ? "właściciel" : hasAdmin ? "admin" : "użytkownik"}
                  {isBanActive(u) ? " · ZBANOWANY" : ""}
                </span>
                <span className="ml-auto flex flex-wrap items-center gap-2">
                  {isOwner && !hasOwner ? (
                    <>
                      <Button size="sm" variant="outline" onClick={() => toggleAdmin(u.id, hasAdmin)}>
                        {hasAdmin ? "Odbierz admina" : "Nadaj admina"}
                      </Button>
                      {isBanActive(u) ? (
                        <Button size="sm" variant="outline" onClick={() => unban(u.id)}>Odbanuj</Button>
                      ) : (
                        <BanDialog userId={u.id} username={u.username} onDone={refresh} />
                      )}
                      <Button size="sm" variant="destructive" onClick={() => removeAccount(u.id, u.username)}>Usuń konto</Button>
                    </>
                  ) : null}
                  {!isOwner && !hasOwner && !hasAdmin ? (
                    <>
                      <Input
                        placeholder="Powód wniosku o bana"
                        className="max-w-[200px]"
                        value={banReasons[u.id] ?? ""}
                        onChange={(e) => setBanReasons((s) => ({ ...s, [u.id]: e.target.value }))}
                      />
                      <Button size="sm" variant="outline" onClick={() => sendBanRequest(u.id)}>
                        Wniosek o bana
                      </Button>
                    </>
                  ) : null}
                </span>
              </div>
            );
          })}
        </TabsContent>

        {isOwner ? (
          <TabsContent value="bans" className="space-y-3 pt-4">
            {banRequests.data?.rows.length === 0 ? (
              <p className="text-sm text-muted-foreground">Brak oczekujących wniosków.</p>
            ) : null}
            {banRequests.data?.rows.map((r) => (
              <div key={r.id} className="panel space-y-2 p-4">
                <p className="text-sm">
                  <span className="font-semibold">{banRequests.data.names[r.requested_by] ?? "moderator"}</span>{" "}
                  zgłasza użytkownika{" "}
                  <Link
                    to="/profil/$id"
                    params={{ id: r.target_user_id }}
                    className="font-semibold text-primary hover:underline"
                  >
                    {banRequests.data.names[r.target_user_id] ?? "użytkownik"}
                  </Link>
                </p>
                <p className="text-sm text-muted-foreground">Powód: {r.reason}</p>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => resolveRequest(r.id, "accept")}>
                    <Check className="h-4 w-4" /> Przyjmij i zbanuj
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => resolveRequest(r.id, "reject")}>
                    <X className="h-4 w-4" /> Odrzuć
                  </Button>
                </div>
              </div>
            ))}
          </TabsContent>
        ) : null}
      </Tabs>
    </PageShell>
  );
}
