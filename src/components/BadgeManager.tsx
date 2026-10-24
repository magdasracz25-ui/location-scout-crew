import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BadgeIcon } from "@/components/BadgeIcon";
import { supabase } from "@/integrations/supabase/client";
import { createBadge, setUserBadge } from "@/lib/admin.functions";

export function BadgeManager({ userId, ownedBadgeIds, onChange }: {
  userId: string; ownedBadgeIds: Set<string>; onChange: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState("award");
  const [busy, setBusy] = useState(false);
  const badges = useQuery({ queryKey: ["all-badges"], queryFn: async () => {
    const { data, error } = await supabase.from("badges").select("*").order("name");
    if (error) throw new Error(error.message);
    return data ?? [];
  } });
  async function award(badgeId: string) {
    setBusy(true);
    try {
      const has = ownedBadgeIds.has(badgeId);
      await setUserBadge({ data: { userId, badgeId, action: has ? "revoke" : "grant" } });
      toast.success(has ? "Odznaka odebrana" : "Odznaka przyznana");
      onChange();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Błąd zapisu"); }
    finally { setBusy(false); }
  }
  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const badge = await createBadge({ data: { name, description, icon } });
      await setUserBadge({ data: { userId, badgeId: badge.id, action: "grant" } });
      setName(""); setDescription("");
      await queryClient.invalidateQueries({ queryKey: ["all-badges"] });
      onChange();
      toast.success("Odznaka utworzona i przyznana");
    } catch (err) { toast.error(err instanceof Error ? err.message : "Błąd zapisu"); }
    finally { setBusy(false); }
  }
  return <section className="space-y-4 border-t border-border pt-5">
    <h2 className="stencil text-xl">Odznaki — zarządzanie właściciela</h2>
    <div className="flex flex-wrap gap-2">{badges.data?.map((b) => <Button key={b.id} size="sm" disabled={busy} title={b.description} variant={ownedBadgeIds.has(b.id) ? "default" : "outline"} onClick={() => award(b.id)}>
      <BadgeIcon icon={b.icon} className="h-4 w-4" />{b.name}
    </Button>)}</div>
    <form onSubmit={create} className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1.5"><Label htmlFor="badge-name">Nazwa odznaki</Label><Input id="badge-name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></div>
      <div className="space-y-1.5"><Label>Symbol</Label><Select value={icon} onValueChange={setIcon}><SelectTrigger aria-label="Symbol odznaki"><SelectValue /></SelectTrigger><SelectContent>
        {Object.entries({ award: "Medal", crown: "Korona", camera: "Aparat", compass: "Kompas", star: "Gwiazda", eye: "Oko", shield: "Tarcza", heart: "Serce" }).map(([value, label]) => <SelectItem key={value} value={value}><span className="flex items-center gap-2"><BadgeIcon icon={value} className="h-4 w-4" />{label}</span></SelectItem>)}
      </SelectContent></Select></div>
      <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="badge-description">Opis odznaki</Label><Textarea id="badge-description" maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} /></div>
      <Button type="submit" disabled={busy || !name.trim()} className="sm:col-span-2 sm:justify-self-start"><Plus className="h-4 w-4" /> Utwórz i przyznaj odznakę</Button>
    </form>
  </section>;
}