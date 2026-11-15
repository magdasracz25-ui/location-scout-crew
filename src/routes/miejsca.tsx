import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { MapPin, Plus, AlertTriangle } from "lucide-react";
import { PageShell } from "@/components/SignInPrompt";
import { Button } from "@/components/ui/button";
import { NameFilter, PlaceFields } from "@/components/PlaceFilters";
import { getCatalogue } from "@/lib/catalogue.functions";
import { matchesPlace } from "@/lib/catalogue";

const catalogueQuery = queryOptions({ queryKey: ["catalogue"], queryFn: () => getCatalogue() });
export const Route = createFileRoute("/miejsca")({
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogueQuery),
  head: () => ({ meta: [{ title: "Miejsca – katalog urbexów | NullZone" }, { name: "description", content: "Szukaj opuszczonych miejsc według nazwy, województwa i typu obiektu." }, { property: "og:title", content: "Miejsca – NullZone" }, { property: "og:description", content: "Katalog miejsc społeczności NullZone według regionu i typu." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Places,
});
function Places() {
  const { data } = useSuspenseQuery(catalogueQuery);
  const [name, setName] = useState(""); const [province, setProvince] = useState(""); const [type, setType] = useState("");
  const places = data.filter((p) => matchesPlace(p, name, province, type));
  return <PageShell><div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1 className="stencil text-3xl">Miejsca</h1><Button asChild><Link to="/dodaj"><Plus />Dodaj miejsce</Link></Button></div>
    <div className="space-y-3 border-b border-border pb-6"><NameFilter value={name} onChange={setName} /><PlaceFields province={province} type={type} onProvince={setProvince} onType={setType} filters /></div>
    <p className="my-4 text-sm text-muted-foreground">Znaleziono: {places.length}</p>
    <div className="grid gap-3 sm:grid-cols-2">{places.map((p) => <Link key={p.id} to="/miejsce/$id" params={{ id: p.id }} className="panel space-y-2 p-4 hover:border-primary"><div className="flex items-start gap-2"><MapPin className="h-5 w-5 shrink-0 text-primary" /><h2 className="min-w-0 break-words text-xl">{p.title}</h2>{p.dangers.length ? <AlertTriangle className="ml-auto h-4 w-4 shrink-0 text-destructive" /> : null}</div><p className="text-sm text-muted-foreground">{[p.city, p.province, p.place_type].filter(Boolean).join(" · ") || "Brak dodatkowych danych"}</p></Link>)}</div>
    {!places.length ? <p className="py-6 text-muted-foreground">Brak miejsc pasujących do filtrów.</p> : null}
  </PageShell>;
}