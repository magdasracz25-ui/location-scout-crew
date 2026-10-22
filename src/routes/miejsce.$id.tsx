import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { PageShell } from "@/components/SignInPrompt";
import { supabase } from "@/integrations/supabase/client";
import { photoUrl } from "@/lib/urbex";

export const Route = createFileRoute("/miejsce/$id")({
  head: () => ({
    meta: [
      { title: "Miejsce – Urbex Polska" },
      { name: "description", content: "Szczegóły opuszczonego miejsca na mapie Urbex Polska." },
      { property: "og:title", content: "Miejsce – Urbex Polska" },
      { property: "og:description", content: "Opis, zdjęcia i zagrożenia." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PlacePage,
});

function PlacePage() {
  const { id } = Route.useParams();
  const q = useQuery({
    queryKey: ["place", id],
    queryFn: async () => {
      const [{ data: place }, { data: photos }] = await Promise.all([
        supabase.from("places").select("*").eq("id", id).maybeSingle(),
        supabase.from("place_photos").select("id, path").eq("place_id", id),
      ]);
      return { place, photos: photos ?? [] };
    },
  });
  const place = q.data?.place;
  return (
    <PageShell>
      {q.isLoading ? (
        <p className="text-muted-foreground">Ładowanie…</p>
      ) : !place ? (
        <p className="text-muted-foreground">Nie znaleziono miejsca.</p>
      ) : (
        <div className="space-y-4">
          <h1 className="stencil text-3xl">{place.title}</h1>
          {place.status !== "approved" ? (
            <p className="text-sm text-warning">Oczekuje na zatwierdzenie przez moderatora.</p>
          ) : null}
          <p className="whitespace-pre-wrap">{place.description}</p>
          {place.dangers.length ? (
            <p className="text-sm text-destructive">Zagrożenia: {place.dangers.join(", ")}</p>
          ) : null}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {q.data?.photos.map((p) => (
              <img key={p.id} src={photoUrl(p.path)} alt={place.title} className="rounded-md" />
            ))}
          </div>
        </div>
      )}
    </PageShell>
  );
}
