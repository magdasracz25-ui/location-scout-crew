import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Eye, MessageSquare, Pencil, Send, UserRound } from "lucide-react";

import { PageShell } from "@/components/SignInPrompt";
import { BadgeIcon } from "@/components/BadgeIcon";
import { BadgeManager } from "@/components/BadgeManager";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useMe } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { deleteUserAccount, setUserBanned, setUserRole } from "@/lib/admin.functions";
import { BanDialog } from "@/components/BanDialog";
import { useNavigate } from "@tanstack/react-router";
import { profileMediaUrl, uploadProfileMedia } from "@/lib/data";
import { createBanRequest, updateMyProfile } from "@/lib/panel.functions";
import { formatDateTime, isBanActive } from "@/lib/urbex";
import { socialUrl } from "@/lib/catalogue";
import { usePushNotify } from "@/hooks/usePush";

export const Route = createFileRoute("/profil/$id")({
  head: () => ({
    meta: [
      { title: "Profil eksploratora – NullZone" },
      { name: "description", content: "Profil użytkownika NullZone: odznaki, miejsca i zdjęcia." },
      { property: "og:title", content: "Profil eksploratora – NullZone" },
      { property: "og:description", content: "Odznaki, miejsca i pozycja w rankingu." },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { id } = Route.useParams();
  const me = useMe();
  const pushNotify = usePushNotify();
  const queryClient = useQueryClient();
  const isOwn = me.userId === id;
  const navigate = useNavigate();

  const [editOpen, setEditOpen] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    username: "",
    bio: "",
    tiktok: "",
    discord: "",
    telegram: "",
    instagram: "",
  });
  const [msg, setMsg] = useState("");
  const [banReason, setBanReason] = useState("");

  async function toggleFollow() {
    if (!me.userId) return;
    const res = q.data?.isFollowing
      ? await supabase.from("follows").delete().eq("follower_id", me.userId).eq("following_id", id)
      : await supabase.from("follows").insert({ follower_id: me.userId, following_id: id });
    if (res.error) { toast.error(res.error.message); return; }
    toast.success(q.data?.isFollowing ? "Przestałeś obserwować" : "Obserwujesz · dostaniesz powiadomienia o nowych miejscach i zdjęciach");
    queryClient.invalidateQueries({ queryKey: ["profile", id] });
  }

  const q = useQuery({
    queryKey: ["profile", id, me.userId],
    queryFn: async () => {
      const [
        { data: profile },
        { data: stats },
        { data: badgeRows },
        { data: places },
        { data: comments },
        { data: roles },
      ] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", id).maybeSingle(),
        supabase.from("leaderboard").select("*").eq("user_id", id).maybeSingle(),
        supabase.from("user_badges").select("badge_id, badges(name, description, icon)").eq("user_id", id),
        supabase.from("places").select("*").eq("author_id", id).order("created_at", { ascending: false }),
        supabase
          .from("comments")
          .select("id, body, created_at, place_id, visited, places(title)")
          .eq("author_id", id)
          .order("created_at", { ascending: false })
          .limit(100),
        supabase.from("user_roles").select("role").eq("user_id", id),
      ]);
      const head = { count: "exact" as const, head: true };
      const [{ count: followers }, { count: following }, { data: myFollow }] = await Promise.all([
        supabase.from("follows").select("follower_id", head).eq("following_id", id),
        supabase.from("follows").select("follower_id", head).eq("follower_id", id),
        me.userId ? supabase.from("follows").select("follower_id").eq("follower_id", me.userId).eq("following_id", id).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      const totalViews = (places ?? []).reduce((sum, p) => sum + (p.views_count ?? 0), 0);
      return {
        followers: (followers ?? 0) + (profile?.bonus_followers ?? 0),
        following: following ?? 0,
        isFollowing: !!myFollow,
        profile,
        stats,
        badges: badgeRows ?? [],
        places: places ?? [],
        comments: comments ?? [],
        roles: (roles ?? []).map((r) => r.role),
        totalViews,
      };
    },
  });

  const p = q.data?.profile;
  const approvedPlaces = (q.data?.places ?? []).filter((x) => x.status === "approved");
  const visited = Array.from(new Map((q.data?.comments ?? []).filter((c) => c.visited).map((c) => [c.place_id, c])).values());
  const card = (place: NonNullable<typeof q.data>["places"][number]) => (
              <Link key={place.id} to="/miejsce/$id" params={{ id: place.id }} className="panel block space-y-1 p-4 transition-colors hover:border-primary">
                <p className="font-semibold">{place.title}</p>
                <p className="text-xs text-muted-foreground">
                  {place.status === "approved" ? "Zatwierdzone" : place.status === "pending" ? "Oczekuje na moderację" : `Odrzucone${place.reject_reason ? `: ${place.reject_reason}` : ""}`} · {formatDateTime(place.created_at)} · <Eye className="inline h-3 w-3" /> {place.views_count}
                </p>
              </Link>
            );

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ["profile", id] });
    queryClient.invalidateQueries({ queryKey: ["me"] });
  }

  function openEdit() {
    if (!p) return;
    setForm({
      username: p.username,
      bio: p.bio ?? "",
      tiktok: p.tiktok ?? "",
      discord: p.discord ?? "",
      telegram: p.telegram ?? "",
      instagram: p.instagram ?? "",
    });
    setEditOpen(true);
    setAvatarFile(null);
    setBannerFile(null);
  }

  async function saveProfile() {
    if (!me.userId) return;
    setSaving(true);
    try {
      const avatarPath = avatarFile ? await uploadProfileMedia(me.userId, "avatar", avatarFile) : undefined;
      const bannerPath = bannerFile ? await uploadProfileMedia(me.userId, "banner", bannerFile) : undefined;
      await updateMyProfile({ data: { ...form, avatar_url: avatarPath, banner_path: bannerPath } });
      toast.success("Profil zapisany");
      setEditOpen(false);
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Błąd zapisu");
    } finally {
      setSaving(false);
    }
  }

  async function sendMessage() {
    if (!msg.trim() || !me.userId) return;
    const { data: sent, error } = await supabase
      .from("messages")
      .insert({ sender_id: me.userId, recipient_id: id, body: msg.trim() })
      .select("id")
      .single();
    pushNotify("message", sent?.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Wiadomość wysłana");
    setMsg("");
  }

  async function toggleRole(hasAdmin: boolean) {
    try {
      await setUserRole({ data: { userId: id, role: "admin", action: hasAdmin ? "revoke" : "grant" } });
      toast.success(hasAdmin ? "Odebrano rolę admina" : "Nadano rolę admina");
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Błąd");
    }
  }

  async function toggleBan() {
    if (!p) return;
    try {
      await setUserBanned({ data: { userId: id, banned: false } });
      toast.success("Odbanowano");
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Błąd");
    }
  }

  async function removeAccount() {
    if (!p || !window.confirm(`Usunąć konto ${p.username}? Zostaną usunięte też jego miejsca, zdjęcia i komentarze. Tego nie można cofnąć.`)) return;
    try {
      await deleteUserAccount({ data: { userId: id } });
      toast.success("Konto usunięte");
      navigate({ to: "/ranking" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Błąd");
    }
  }

  async function sendBanRequest() {
    if (banReason.trim().length < 3) {
      toast.error("Podaj powód (min. 3 znaki)");
      return;
    }
    try {
      await createBanRequest({ data: { targetUserId: id, reason: banReason.trim() } });
      toast.success("Wniosek o bana wysłany do właściciela");
      setBanReason("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Błąd");
    }
  }

  if (q.isLoading) {
    return (
      <PageShell>
        <p className="text-muted-foreground">Ładowanie…</p>
      </PageShell>
    );
  }

  if (!p) {
    return (
      <PageShell>
        <p className="text-muted-foreground">Nie znaleziono profilu.</p>
      </PageShell>
    );
  }

  const targetRoles = q.data?.roles ?? [];
  const hasAdmin = targetRoles.includes("admin");
  const hasOwner = targetRoles.includes("owner");
  const ownedBadgeIds = new Set(q.data?.badges.map((b) => b.badge_id));
  const socials = [
    { label: "TikTok", value: p.tiktok },
    { label: "Discord", value: p.discord },
    { label: "Telegram", value: p.telegram },
    { label: "Instagram", value: p.instagram },
  ].filter((s) => s.value);

  return (
    <PageShell>
      <div className="space-y-6">
        <section className="space-y-4">
          {p.banner_path ? <img src={profileMediaUrl(p.banner_path)} alt={`Baner profilu ${p.username}`} className="aspect-[3/1] w-full rounded-md object-cover" /> : null}
          <div className="flex items-center gap-4">
            {p.avatar_url ? <img src={profileMediaUrl(p.avatar_url)} alt={`Zdjęcie profilowe ${p.username}`} className="h-20 w-20 shrink-0 rounded-full border-2 border-border object-cover" /> : <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-muted"><UserRound className="h-9 w-9 text-muted-foreground" /></div>}
            <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="stencil break-words text-3xl">{p.username}</h1>
            {hasOwner ? (
              <span className="rounded-sm bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                Właściciel
              </span>
            ) : hasAdmin ? (
              <span className="rounded-sm bg-secondary px-2 py-0.5 text-xs font-semibold">Admin</span>
            ) : null}
            {isBanActive(p) ? (
              <span className="rounded-sm bg-destructive px-2 py-0.5 text-xs font-semibold text-destructive-foreground">
                Zbanowany
              </span>
            ) : null}
            {isOwn ? (
              <Button size="sm" variant="outline" className="ml-auto" onClick={openEdit}>
                <Pencil className="h-4 w-4" /> Edytuj profil
              </Button>
            ) : null}
          </div>
            </div>
          </div>
          {p.bio ? <p className="text-sm text-muted-foreground">{p.bio}</p> : null}

          {socials.length ? (
            <div className="flex flex-wrap gap-2">
              {socials.map((s) => (
                socialUrl(s.label, s.value) ? <a key={s.label} href={socialUrl(s.label, s.value)} target="_blank" rel="noopener noreferrer" className="max-w-full break-all rounded-sm border border-border px-2 py-2 text-sm text-primary hover:underline">{s.label}: {s.value} ↗</a> : <span key={s.label} className="max-w-full break-all px-2 py-2 text-sm">{s.label}: {s.value}</span>
              ))}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span>Obserwują: <b>{q.data?.followers ?? 0}</b></span>
            <span>Obserwuje: <b>{q.data?.following ?? 0}</b></span>
            {me.userId && !isOwn ? (
              <Button size="sm" variant={q.data?.isFollowing ? "outline" : "default"} onClick={toggleFollow}>
                {q.data?.isFollowing ? "Obserwujesz · przestań" : "Obserwuj"}
              </Button>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            Konto założone: {formatDateTime(p.created_at)} · Ostatnio aktywny: {p.last_seen_at ? formatDateTime(p.last_seen_at) : "brak danych"}
          </p>
          <p className="text-sm">
            Miejsca: {q.data?.stats?.places_count ?? 0} · Zdjęcia: {q.data?.stats?.photos_count ?? 0} · Punkty:{" "}
            {q.data?.stats?.score ?? 0} · <Eye className="inline h-3.5 w-3.5" /> {q.data?.totalViews ?? 0}{" "}
            wyświetleń
          </p>

          {q.data?.badges.length ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {q.data.badges.map((b) => (
                <span
                  key={b.badge_id}
                  title={b.badges?.description ?? ""}
                  className="flex items-center gap-1 rounded-sm bg-secondary px-2 py-1 text-xs"
                >
                  <BadgeIcon icon={b.badges?.icon} className="h-3.5 w-3.5 text-primary" /> {b.badges?.name}
                </span>
              ))}
            </div>
          ) : null}
        </section>

        {!isOwn && me.userId ? (
          <div className="panel flex flex-wrap items-center gap-2 p-4">
            <Input
              placeholder="Napisz wiadomość…"
              value={msg}
              onChange={(e) => setMsg(e.target.value)}
              className="min-w-[200px] flex-1"
            />
            <Button size="sm" onClick={sendMessage}>
              <Send className="h-4 w-4" /> Wyślij
            </Button>
          </div>
        ) : null}

        {me.isOwner && !isOwn && !hasOwner ? (
          <div className="panel space-y-3 p-4">
            <h2 className="stencil text-lg">Zarządzanie (właściciel)</h2>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => toggleRole(hasAdmin)}>
                {hasAdmin ? "Odbierz rolę admina" : "Nadaj rolę admina"}
              </Button>
              {isBanActive(p) ? (
                <Button size="sm" variant="outline" onClick={toggleBan}>Odbanuj</Button>
              ) : (
                <BanDialog userId={id} username={p.username} onDone={refresh} />
              )}
              <Button size="sm" variant="destructive" onClick={removeAccount}>Usuń konto</Button>
            </div>
          </div>
        ) : null}

        {me.isOwner ? <BadgeManager userId={id} ownedBadgeIds={ownedBadgeIds} onChange={refresh} /> : null}

        {me.isStaff && !me.isOwner && !isOwn && !hasOwner && !hasAdmin ? (
          <div className="panel flex flex-wrap items-center gap-2 p-4">
            <Input
              placeholder="Powód wniosku o bana…"
              value={banReason}
              onChange={(e) => setBanReason(e.target.value)}
              className="min-w-[200px] flex-1"
            />
            <Button size="sm" variant="outline" onClick={sendBanRequest}>
              Wyślij wniosek o bana
            </Button>
          </div>
        ) : null}

        <Tabs defaultValue="miejsca">
          <TabsList className="flex h-auto w-full flex-wrap">
            <TabsTrigger value="miejsca">Miejsca</TabsTrigger>
            <TabsTrigger value="odwiedzone">Odwiedzone</TabsTrigger>
            <TabsTrigger value="dodane">Dodane</TabsTrigger>
            <TabsTrigger value="komentarze">Komentarze</TabsTrigger>
          </TabsList>
          <TabsContent value="miejsca" className="grid gap-3 sm:grid-cols-2">
            {approvedPlaces.length ? approvedPlaces.map(card) : <p className="text-sm text-muted-foreground">Brak zatwierdzonych miejsc.</p>}
          </TabsContent>
          <TabsContent value="odwiedzone" className="grid gap-3 sm:grid-cols-2">
            {visited.length ? visited.map((c) => <Link key={c.place_id} to="/miejsce/$id" params={{ id: c.place_id }} className="panel block p-4 hover:border-primary"><p className="font-semibold">{c.places?.title ?? "Miejsce"}</p><p className="text-xs text-muted-foreground">Był tutaj · {formatDateTime(c.created_at)}</p></Link>) : <p className="text-sm text-muted-foreground">Brak odwiedzonych miejsc.</p>}
          </TabsContent>
          <TabsContent value="dodane" className="grid gap-3 sm:grid-cols-2">
            {q.data?.places.length ? q.data.places.map(card) : <p className="text-sm text-muted-foreground">Brak dodanych miejsc.</p>}
          </TabsContent>
          <TabsContent value="komentarze" className="space-y-3">
            {q.data?.comments.length === 0 ? <p className="text-sm text-muted-foreground">Brak komentarzy.</p> : null}
            {q.data?.comments.map((c) => (
              <div key={c.id} className="panel space-y-1 p-3">
                <p className="text-xs text-muted-foreground">
                  <MessageSquare className="inline h-3 w-3" /> Komentarz w{" "}
                  <Link to="/miejsce/$id" params={{ id: c.place_id }} className="text-primary hover:underline">{c.places?.title ?? "miejsce"}</Link> · {formatDateTime(c.created_at)}
                </p>
                <p className="text-sm">{c.body}</p>
              </div>
            ))}
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogTrigger asChild>
          <span className="hidden" />
        </DialogTrigger>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edytuj profil</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5"><Label htmlFor="profile-avatar">Zdjęcie profilowe</Label><Input id="profile-avatar" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setAvatarFile(e.target.files?.[0] ?? null)} /></div>
            <div className="space-y-1.5"><Label htmlFor="profile-banner">Baner profilu</Label><Input id="profile-banner" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setBannerFile(e.target.files?.[0] ?? null)} /></div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-username">Nazwa użytkownika</Label>
              <Input
                id="profile-username"
                value={form.username}
                maxLength={30}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>O mnie</Label>
              <Textarea
                value={form.bio}
                maxLength={500}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>TikTok</Label>
                <Input
                  placeholder="@nick"
                  value={form.tiktok}
                  onChange={(e) => setForm({ ...form, tiktok: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Discord</Label>
                <Input
                  placeholder="Link zaproszenia lub ID użytkownika"
                  value={form.discord}
                  onChange={(e) => setForm({ ...form, discord: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Telegram</Label>
                <Input
                  placeholder="@nick"
                  value={form.telegram}
                  onChange={(e) => setForm({ ...form, telegram: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Instagram</Label>
                <Input
                  placeholder="@nick"
                  value={form.instagram}
                  onChange={(e) => setForm({ ...form, instagram: e.target.value })}
                />
              </div>
            </div>
            <Button className="w-full" disabled={saving} onClick={saveProfile}>
              {saving ? "Zapisywanie…" : "Zapisz zmiany"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
