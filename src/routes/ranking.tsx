import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Trophy } from "lucide-react";

import { PageShell } from "@/components/SignInPrompt";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/ranking")({
  head: () => ({
    meta: [
      { title: "Ranking eksploratorów – Urbex Polska" },
      { name: "description", content: "Ranking użytkowników Urbex Polska według dodanych miejsc i zdjęć." },
      { property: "og:title", content: "Ranking eksploratorów – Urbex Polska" },
      { property: "og:description", content: "Kto dodał najwięcej miejsc i zdjęć?" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RankingPage,
});

export const leaderboardQuery = {
  queryKey: ["leaderboard"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("leaderboard")
      .select("*")
      .order("score", { ascending: false })
      .order("photos_count", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  },
};

function RankingPage() {
  const { data, isLoading } = useQuery(leaderboardQuery);
  return (
    <PageShell>
      <h1 className="stencil mb-2 flex items-center gap-2 text-3xl">
        <Trophy className="h-7 w-7 text-gold" /> Ranking
      </h1>
      <p className="mb-6 text-sm text-muted-foreground">
        10 pkt za miejsce · 2 pkt za zdjęcie · 10 pkt za komentarz · 5 pkt za wyświetlenie Twojego miejsca.
      </p>
      <div className="panel overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-3">#</th>
              <th className="p-3">Użytkownik</th>
              <th className="p-3 text-right">Miejsca</th>
              <th className="p-3 text-right">Zdjęcia</th>
              <th className="p-3 text-right">Punkty</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={5} className="p-4 text-muted-foreground">Ładowanie…</td>
              </tr>
            ) : (
              (data ?? []).filter((row) => row.user_id).map((row, i) => (
                <tr key={row.user_id} className="border-t border-border">
                  <td className="stencil p-3 text-primary">{i + 1}</td>
                  <td className="p-3">
                    <Link to="/profil/$id" params={{ id: row.user_id ?? "" }} className="hover:text-primary">
                      {row.username}
                    </Link>
                  </td>
                  <td className="p-3 text-right">{row.places_count}</td>
                  <td className="p-3 text-right">{row.photos_count}</td>
                  <td className="p-3 text-right font-semibold">{row.score}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </PageShell>
  );
}
