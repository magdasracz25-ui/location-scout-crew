import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { UserRound, Search } from "lucide-react";
import { PageShell } from "@/components/SignInPrompt";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { profileMediaUrl } from "@/lib/data";

export const Route = createFileRoute("/uzytkownicy")({
  head: () => ({ meta: [{ title: "Użytkownicy – NullZone" }, { name: "description", content: "Znajdź eksploratorów NullZone po nazwie użytkownika." }, { property: "og:title", content: "Użytkownicy – NullZone" }, { property: "og:description", content: "Wyszukaj profile społeczności NullZone." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Users,
});
function Users() {
  const [name, setName] = useState("");
  const q = useQuery({ queryKey: ["users-search", name.trim()], queryFn: async () => {
    let query = supabase.from("profiles").select("id,username,avatar_url").order("username").limit(50);
    if (name.trim()) query = query.ilike("username", `%${name.trim().replace(/[\\%_]/g, "\\$&")}%`);
    const { data, error } = await query; if (error) throw error; return data ?? [];
  } });
  return <PageShell><h1 className="stencil mb-6 text-3xl">Użytkownicy</h1><Label htmlFor="username-search">Nazwa użytkownika</Label><div className="relative mt-2"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input id="username-search" type="search" className="pl-9" placeholder="Szukaj użytkownika…" value={name} onChange={(e) => setName(e.target.value)} /></div>
    <div className="mt-6 grid gap-3 sm:grid-cols-2">{q.data?.map((p) => <Link key={p.id} to="/profil/$id" params={{ id: p.id }} className="panel flex items-center gap-3 p-4 hover:border-primary">{p.avatar_url ? <img src={profileMediaUrl(p.avatar_url)} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-full object-cover" /> : <UserRound className="h-10 w-10 shrink-0 text-muted-foreground" />}<span className="min-w-0 break-words font-semibold">{p.username}</span></Link>)}</div>
    {q.isLoading ? <p className="mt-4 text-muted-foreground">Ładowanie…</p> : q.isError ? <p className="mt-4 text-destructive">Nie udało się wczytać użytkowników.</p> : !q.data?.length ? <p className="mt-4 text-muted-foreground">Nie znaleziono użytkowników.</p> : null}
  </PageShell>;
}