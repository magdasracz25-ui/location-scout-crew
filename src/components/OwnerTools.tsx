import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { setUserBonus } from "@/lib/admin.functions";

export function BonusManager() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [edits, setEdits] = useState<Record<string, { p: string; f: string }>>({});
  const rows = useQuery({
    queryKey: ["panel", "bonus"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, username, bonus_points, bonus_followers").order("username");
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
  async function save(id: string, p: string, f: string) {
    try {
      await setUserBonus({ data: { userId: id, bonusPoints: Number(p) || 0, bonusFollowers: Math.max(0, Number(f) || 0) } });
      toast.success("Zapisano");
      qc.invalidateQueries({ queryKey: ["panel", "bonus"] });
      qc.invalidateQueries({ queryKey: ["profile", id] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Błąd");
    }
  }
  const list = (rows.data ?? []).filter((u) => u.username.toLowerCase().includes(search.toLowerCase()));
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Dodatkowe punkty doliczają się do rankingu, a dodatkowi obserwujący do licznika „Obserwują” na profilu.</p>
      <Input placeholder="Szukaj użytkownika…" value={search} onChange={(e) => setSearch(e.target.value)} />
      {list.map((u) => {
        const e = edits[u.id] ?? { p: String(u.bonus_points), f: String(u.bonus_followers) };
        const set = (v: Partial<typeof e>) => setEdits((s) => ({ ...s, [u.id]: { ...e, ...v } }));
        return (
          <div key={u.id} className="panel flex flex-wrap items-end gap-2 p-3">
            <p className="min-w-[120px] flex-1 font-semibold">{u.username}</p>
            <label className="text-xs">Dodatkowe punkty<Input type="number" className="w-28" value={e.p} onChange={(ev) => set({ p: ev.target.value })} /></label>
            <label className="text-xs">Dodatkowi obserwujący<Input type="number" min={0} className="w-28" value={e.f} onChange={(ev) => set({ f: ev.target.value })} /></label>
            <Button size="sm" onClick={() => save(u.id, e.p, e.f)}>Zapisz</Button>
          </div>
        );
      })}
    </div>
  );
}

export function AdsManager() {
  const qc = useQueryClient();
  const [form, setForm] = useState({ title: "", image_url: "", link_url: "https://" });
  const ads = useQuery({
    queryKey: ["ads", "all"],
    queryFn: async () => {
      const { data, error } = await supabase.from("ads").select("*").order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["ads"] });
  async function add() {
    if (!form.title.trim() || !form.link_url.startsWith("https://")) { toast.error("Podaj tytuł i link zaczynający się od https://"); return; }
    if (form.image_url && !form.image_url.startsWith("https://")) { toast.error("Link do obrazka musi zaczynać się od https://"); return; }
    const { error } = await supabase.from("ads").insert({ title: form.title.trim(), image_url: form.image_url.trim(), link_url: form.link_url.trim() });
    if (error) { toast.error(error.message); return; }
    toast.success("Reklama dodana");
    setForm({ title: "", image_url: "", link_url: "https://" });
    refresh();
  }
  async function toggle(id: string, active: boolean) {
    const { error } = await supabase.from("ads").update({ active }).eq("id", id);
    if (error) toast.error(error.message); else refresh();
  }
  async function remove(id: string) {
    if (!window.confirm("Usunąć reklamę?")) return;
    const { error } = await supabase.from("ads").delete().eq("id", id);
    if (error) toast.error(error.message); else refresh();
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Włączone reklamy wyświetlają się na dole każdej strony, nad stopką.</p>
      <div className="panel grid gap-2 p-4">
        <Input placeholder="Tytuł reklamy" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <Input placeholder="Link do obrazka (https://…, opcjonalnie)" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} />
        <Input placeholder="Link po kliknięciu (https://…)" value={form.link_url} onChange={(e) => setForm({ ...form, link_url: e.target.value })} />
        <Button onClick={add}>Dodaj reklamę</Button>
      </div>
      {(ads.data ?? []).map((ad) => (
        <div key={ad.id} className="panel flex flex-wrap items-center gap-3 p-3">
          <p className="min-w-0 flex-1 truncate font-semibold">{ad.title}</p>
          <label className="flex items-center gap-2 text-xs">Włączona <Switch checked={ad.active} onCheckedChange={(v) => toggle(ad.id, v)} /></label>
          <Button size="sm" variant="destructive" onClick={() => remove(ad.id)}>Usuń</Button>
        </div>
      ))}
    </div>
  );
}

export function AdBanner() {
  const ads = useQuery({
    queryKey: ["ads", "active"],
    queryFn: async () => {
      const { data } = await supabase.from("ads").select("id, title, image_url, link_url").eq("active", true);
      return data ?? [];
    },
  });
  const list = ads.data ?? [];
  const ad = list[Math.floor(Date.now() / 60000) % Math.max(1, list.length)];
  if (!ad) return null;
  return (
    <aside className="mx-auto w-full max-w-5xl px-4 py-3">
      <a href={ad.link_url} target="_blank" rel="noopener noreferrer sponsored" className="panel flex items-center gap-3 p-3 hover:border-primary">
        {ad.image_url ? <img src={ad.image_url} alt={ad.title} className="h-16 w-28 shrink-0 rounded-sm object-cover" loading="lazy" /> : null}
        <span className="min-w-0 flex-1"><span className="block text-[10px] uppercase text-muted-foreground">Reklama</span><span className="font-semibold">{ad.title}</span></span>
      </a>
    </aside>
  );
}
