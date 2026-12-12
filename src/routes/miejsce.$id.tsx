import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Eye, Trash2 } from "lucide-react";

import { PageShell } from "@/components/SignInPrompt";
import { PlaceCommunity } from "@/components/PlaceCommunity";
import { PhotoUpload } from "@/components/PhotoUpload";
import { Button } from "@/components/ui/button";
import { useMe } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { deletePhoto, deletePlace } from "@/lib/panel.functions";
import { formatDateTime, photoUrl } from "@/lib/urbex";
import { PlaceAdSense } from "@/components/PlaceAdSense";

export const Route = createFileRoute("/miejsce/$id")({
  head: () => ({
    meta: [
      { title: "Miejsce – NullZone" },
      { name: "description", content: "Szczegóły opuszczonego miejsca na mapie NullZone." },
      { property: "og:title", content: "Miejsce – NullZone" },
      { property: "og:description", content: "Opis, zdjęcia i zagrożenia." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PlacePage,
});

function PlacePage() {
  const { id } = Route.useParams();
  const me = useMe();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const counted = useRef<string | null>(null);
  const [loadedPhotoPlace, setLoadedPhotoPlace] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["place", id, me.userId],
    queryFn: async () => {
      const [{ data: place }, { data: photos }] = await Promise.all([
        supabase.from("places").select("*").eq("id", id).maybeSingle(),
        supabase.from("place_photos").select("id, path").eq("place_id", id),
      ]);
      let authorName: string | null = null;
      if (place) {
        const { data: author } = await supabase
          .from("profiles")
          .select("username")
          .eq("id", place.author_id)
          .maybeSingle();
        authorName = author?.username ?? null;
      }
      return { place, photos: photos ?? [], authorName };
    },
  });

  const place = q.data?.place;

  useEffect(() => {
    if (!place || place.status !== "approved" || counted.current === id) return;
    counted.current = id;
    supabase
      .rpc("increment_place_views", { _place_id: id })
      .then(({ error }) => {
        if (error) { counted.current = null; return; }
        queryClient.invalidateQueries({ queryKey: ["place", id] });
        queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
        queryClient.invalidateQueries({ queryKey: ["profile"] });
      });
  }, [place, id, queryClient]);

  async function removePlace() {
    if (!window.confirm("Na pewno usunąć to miejsce wraz ze zdjęciami?")) return;
    try {
      await deletePlace({ data: { placeId: id } });
      toast.success("Miejsce usunięte");
      navigate({ to: "/" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Błąd usuwania");
    }
  }

  async function removePhoto(photoId: string) {
    if (!window.confirm("Usunąć to zdjęcie?")) return;
    try {
      await deletePhoto({ data: { photoId } });
      toast.success("Zdjęcie usunięte");
      queryClient.invalidateQueries({ queryKey: ["place", id] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Błąd usuwania");
    }
  }

  return (
    <PageShell>
      {q.isLoading ? (
        <p className="text-muted-foreground">Ładowanie…</p>
      ) : !place ? (
        <p className="text-muted-foreground">Nie znaleziono miejsca.</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="stencil text-3xl">{place.title}</h1>
            <span className="flex items-center gap-1 text-sm text-muted-foreground">
              <Eye className="h-4 w-4" /> {place.views_count}
            </span>
            {me.isStaff ? (
              <Button size="sm" variant="destructive" className="ml-auto" onClick={removePlace}>
                <Trash2 className="h-4 w-4" /> Usuń miejsce
              </Button>
            ) : null}
          </div>

          <p className="text-sm text-muted-foreground">
            Dodał{" "}
            <Link to="/profil/$id" params={{ id: place.author_id }} className="text-primary hover:underline">
              {q.data?.authorName ?? "użytkownik"}
            </Link>{" "}
            · {formatDateTime(place.created_at)}
            {place.city ? ` · ${place.city}` : ""}
            {place.province ? ` · ${place.province}` : ""}
            {place.place_type ? ` · ${place.place_type}` : ""}
          </p>

          {place.status !== "approved" ? (
            <p className="text-sm text-warning">
              {place.status === "pending"
                ? "Oczekuje na zatwierdzenie przez moderatora."
                : `Odrzucone${place.reject_reason ? `: ${place.reject_reason}` : ""}`}
            </p>
          ) : null}

          <p className="whitespace-pre-wrap">{place.description}</p>

          {place.dangers.length ? (
            <p className="text-sm text-destructive">Zagrożenia: {place.dangers.join(", ")}</p>
          ) : null}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {q.data?.photos.map((p) => (
              <div key={p.id} className="group relative">
                <img src={photoUrl(p.path)} alt={place.title} loading="lazy" onLoad={() => setLoadedPhotoPlace(id)} className="aspect-[4/3] w-full rounded-md object-cover" />
                {me.isStaff ? (
                  <Button
                    size="sm"
                    variant="destructive"
                    className="absolute right-2 top-2 opacity-0 transition-opacity group-hover:opacity-100"
                    onClick={() => removePhoto(p.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
          <PlaceAdSense place={place} photoLoaded={loadedPhotoPlace === id && (q.data?.photos.length ?? 0) > 0} />
          {place.status === "approved" ? <PhotoUpload placeId={id} /> : null}
          {place.status === "approved" ? <PlaceCommunity placeId={id} /> : null}
        </div>
      )}
    </PageShell>
  );
}
