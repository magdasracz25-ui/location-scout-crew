import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { PageShell } from "@/components/SignInPrompt";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/profil/$id")({
  head: () => ({
    meta: [
      { title: "Profil eksploratora – Urbex Polska" },
      { name: "description", content: "Profil użytkownika Urbex Polska: odznaki, miejsca i zdjęcia." },
      { property: "og:title", content: "Profil eksploratora – Urbex Polska" },
      { property: "og:description", content: "Odznaki, miejsca i pozycja w rankingu." },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { id } = Route.useParams();
  const q = useQuery({
    queryKey: ["profile", id],
    queryFn: async () => {
      const [{ data: profile }, { data: stats }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", id).maybeSingle(),
        supabase.from("leaderboard").select("*").eq("user_id", id).maybeSingle(),
      ]);
      return { profile, stats };
    },
  });
  const p = q.data?.profile;
  return (
    <PageShell>
      {!p ? (
        <p className="text-muted-foreground">{q.isLoading ? "Ładowanie…" : "Nie znaleziono profilu."}</p>
      ) : (
        <div className="panel space-y-2 p-6">
          <h1 className="stencil text-3xl">{p.username}</h1>
          {p.bio ? <p className="text-sm text-muted-foreground">{p.bio}</p> : null}
          <p className="text-sm">
            Miejsca: {q.data?.stats?.places_count ?? 0} · Zdjęcia: {q.data?.stats?.photos_count ?? 0} ·
            Punkty: {q.data?.stats?.score ?? 0}
          </p>
        </div>
      )}
    </PageShell>
  );
}
