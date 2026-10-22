import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, MapPin, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { UrbexMap, type MapMarker } from "@/components/map/UrbexMap";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/urbex";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Urbex Polska – mapa opuszczonych miejsc w Polsce" },
      {
        name: "description",
        content:
          "Przeglądaj mapę opuszczonych miejsc dodanych przez społeczność, sprawdzaj zagrożenia i dziel się zdjęciami.",
      },
      { property: "og:title", content: "Urbex Polska – mapa opuszczonych miejsc w Polsce" },
      {
        property: "og:description",
        content: "Mapa opuszczonych miejsc dodanych przez społeczność Urbex Polska.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [onlyDanger, setOnlyDanger] = useState(false);
  const [focus, setFocus] = useState<[number, number] | null>(null);

  const places = useQuery({
    queryKey: ["places", "approved"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("places")
        .select("id, title, city, lat, lng, dangers, created_at")
        .eq("status", "approved")
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (places.data ?? []).filter((p) => {
      if (onlyDanger && p.dangers.length === 0) return false;
      if (!q) return true;
      return p.title.toLowerCase().includes(q) || (p.city ?? "").toLowerCase().includes(q);
    });
  }, [places.data, query, onlyDanger]);

  const markers: MapMarker[] = filtered.map((p) => ({
    id: p.id,
    lat: p.lat,
    lng: p.lng,
    title: p.title,
    ...(p.city ? { subtitle: p.city } : {}),
    status: p.dangers.length ? "danger" : "approved",
  }));

  return (
    <main className="flex flex-1 flex-col lg:flex-row">
      <aside className="flex w-full flex-col border-b border-border lg:h-[calc(100vh-4rem)] lg:w-96 lg:border-b-0 lg:border-r">
        <div className="space-y-3 border-b border-border p-4">
          <h1 className="stencil text-2xl">Mapa miejsc</h1>
          <p className="text-xs text-muted-foreground">
            Wszystkie punkty dodali eksploratorzy i zatwierdzili moderatorzy. Wchodź tylko tam, gdzie
            masz zgodę właściciela.
          </p>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Szukaj po nazwie lub mieście…"
              className="pl-8"
            />
          </div>
          <div className="flex items-center gap-2">
            <Switch id="danger" checked={onlyDanger} onCheckedChange={setOnlyDanger} />
            <Label htmlFor="danger" className="text-sm">
              Tylko miejsca z zagrożeniami
            </Label>
          </div>
        </div>
        <div className="max-h-72 flex-1 overflow-y-auto lg:max-h-none">
          {places.isLoading ? (
            <p className="p-4 text-sm text-muted-foreground">Ładowanie miejsc…</p>
          ) : places.isError ? (
            <p className="p-4 text-sm text-destructive">Nie udało się wczytać miejsc.</p>
          ) : filtered.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">
              Brak miejsc.{" "}
              <Link to="/dodaj" className="text-primary underline">
                Dodaj pierwsze
              </Link>
            </p>
          ) : (
            <ul>
              {filtered.map((p) => (
                <li key={p.id} className="border-b border-border">
                  <button
                    type="button"
                    onClick={() => setFocus([p.lat, p.lng])}
                    onDoubleClick={() => navigate({ to: "/miejsce/$id", params: { id: p.id } })}
                    className="flex w-full items-start gap-3 p-3 text-left transition-colors hover:bg-muted/50"
                  >
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{p.title}</span>
                      <span className="block text-xs text-muted-foreground">
                        {p.city ? `${p.city} · ` : ""}
                        {formatDate(p.created_at)}
                      </span>
                    </span>
                    {p.dangers.length ? (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
                    ) : null}
                  </button>
                  <Link
                    to="/miejsce/$id"
                    params={{ id: p.id }}
                    className="block px-10 pb-2 text-xs text-primary hover:underline"
                  >
                    Zobacz szczegóły →
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
      <section className="relative h-[60vh] flex-1 lg:h-[calc(100vh-4rem)]">
        <UrbexMap
          markers={markers}
          recenter={focus}
          onMarkerClick={(id) => navigate({ to: "/miejsce/$id", params: { id } })}
        />
      </section>
    </main>
  );
}
