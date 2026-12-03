import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { PageShell } from "@/components/SignInPrompt";
import { UrbexMap } from "@/components/map/UrbexMap";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useMe } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { uploadPlacePhotos } from "@/lib/data";
import { DANGER_OPTIONS } from "@/lib/urbex";
import { PlaceFields } from "@/components/PlaceFilters";
import { usePushNotify } from "@/hooks/usePush";

export const Route = createFileRoute("/_authenticated/dodaj")({
  head: () => ({
    meta: [
      { title: "Dodaj miejsce – NullZone" },
      { name: "description", content: "Dodaj nowe opuszczone miejsce na mapę NullZone." },
      { property: "og:title", content: "Dodaj miejsce – NullZone" },
      { property: "og:description", content: "Zaznacz miejsce na mapie, opisz je i dodaj zdjęcia." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AddPlace,
});

function AddPlace() {
  const { userId, profile } = useMe();
  const pushNotify = usePushNotify();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [city, setCity] = useState("");
  const [province, setProvince] = useState("");
  const [placeType, setPlaceType] = useState("");
  const [dangers, setDangers] = useState<string[]>([]);
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);

  if (profile?.banned) {
    return (
      <PageShell>
        <p className="panel p-6 text-destructive">Twoje konto jest zablokowane.</p>
      </PageShell>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;
    if (!point) {
      toast.error("Kliknij na mapie, aby zaznaczyć lokalizację");
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await supabase
        .from("places")
        .insert({
          author_id: userId,
          title: title.trim(),
          description: description.trim(),
          city: city.trim() || null,
          province: province || null,
          place_type: placeType || null,
          lat: point.lat,
          lng: point.lng,
          dangers,
        })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      pushNotify("place", data.id);
      if (files.length) await uploadPlacePhotos(data.id, userId, files);
      queryClient.invalidateQueries();
      toast.success("Miejsce wysłane do zatwierdzenia przez moderatora");
      navigate({ to: "/miejsce/$id", params: { id: data.id } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Nie udało się dodać miejsca");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageShell>
      <h1 className="stencil mb-6 text-3xl">Dodaj miejsce</h1>
      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="t">Tytuł</Label>
            <Input id="t" required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c">Miejscowość / region (opcjonalnie)</Label>
            <Input id="c" maxLength={80} value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="d">Opis</Label>
            <Textarea
              id="d"
              rows={6}
              maxLength={4000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <PlaceFields province={province} type={placeType} onProvince={setProvince} onType={setPlaceType} />
          <div className="space-y-2">
            <Label>Zagrożenia</Label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {DANGER_OPTIONS.map((d) => (
                <label key={d} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={dangers.includes(d)}
                    onCheckedChange={(v) =>
                      setDangers((prev) => (v ? [...prev, d] : prev.filter((x) => x !== d)))
                    }
                  />
                  {d}
                </label>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="f">Zdjęcia</Label>
            <Input
              id="f"
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            />
            {files.length ? (
              <p className="text-xs text-muted-foreground">Wybrano: {files.length}</p>
            ) : null}
          </div>
        </div>
        <div className="space-y-2">
          <Label>Lokalizacja – kliknij na mapie</Label>
          <div className="h-96 overflow-hidden rounded-md border border-border lg:h-[520px]">
            <UrbexMap
              onPick={(lat, lng) => setPoint({ lat, lng })}
              markers={point ? [{ id: "new", lat: point.lat, lng: point.lng, title: title || "Nowe miejsce", status: "pending" }] : []}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {point ? `Zaznaczono: ${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}` : "Nie zaznaczono jeszcze punktu."}
          </p>
        </div>
        <div className="lg:col-span-2">
          <Button type="submit" disabled={busy} size="lg">
            {busy ? "Wysyłanie…" : "Wyślij do zatwierdzenia"}
          </Button>
        </div>
      </form>
    </PageShell>
  );
}
