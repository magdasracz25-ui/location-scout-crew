import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PROVINCES, PLACE_TYPES } from "@/lib/catalogue";

export function PlaceFields({ province, type, onProvince, onType, filters = false }: { province: string; type: string; onProvince: (v: string) => void; onType: (v: string) => void; filters?: boolean }) {
  return <div className="grid gap-3 sm:grid-cols-2">
    <div className="space-y-1.5"><Label htmlFor="province">Województwo</Label><select id="province" className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm" value={province} onChange={(e) => onProvince(e.target.value)}><option value="">{filters ? "Wszystkie województwa" : "Wybierz województwo"}</option>{PROVINCES.map((p) => <option key={p}>{p}</option>)}</select></div>
    <div className="space-y-1.5"><Label htmlFor="place-type">Typ miejsca</Label><select id="place-type" className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm" value={type} onChange={(e) => onType(e.target.value)}><option value="">{filters ? "Wszystkie typy" : "Wybierz typ miejsca"}</option>{PLACE_TYPES.map((p) => <option key={p}>{p}</option>)}</select></div>
  </div>;
}

export function NameFilter({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <div className="space-y-1.5"><Label htmlFor="place-name">Nazwa lub miejscowość</Label><Input id="place-name" type="search" placeholder="Szukaj miejsca…" value={value} onChange={(e) => onChange(e.target.value)} /></div>;
}