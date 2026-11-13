import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { setUserBanned } from "@/lib/admin.functions";

const UNITS = { min: 1, h: 60, d: 1440, forever: 0 } as const;

export function BanDialog({ userId, username, onDone }: { userId: string; username: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState(1);
  const [unit, setUnit] = useState<keyof typeof UNITS>("d");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (reason.trim().length < 3) { toast.error("Podaj powód bana (min. 3 znaki)"); return; }
    setBusy(true);
    try {
      const durationMinutes = unit === "forever" ? null : Math.max(1, Math.floor(amount)) * UNITS[unit];
      await setUserBanned({ data: { userId, banned: true, reason: reason.trim(), durationMinutes } });
      toast.success(`Zbanowano ${username}`);
      setOpen(false);
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Błąd");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="destructive">Zbanuj</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Ban dla {username}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="ban-reason">Powód (zobaczy go użytkownik)</Label>
            <Textarea id="ban-reason" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Czas trwania</Label>
            <div className="flex gap-2">
              <Input type="number" min={1} className="w-24" disabled={unit === "forever"} value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
              <select className="h-10 flex-1 rounded-md border border-input bg-background px-3 text-sm" value={unit} onChange={(e) => setUnit(e.target.value as keyof typeof UNITS)}>
                <option value="min">minut</option>
                <option value="h">godzin</option>
                <option value="d">dni</option>
                <option value="forever">na zawsze</option>
              </select>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Miejsca i zdjęcia użytkownika zostaną na stronie.</p>
          <Button variant="destructive" className="w-full" disabled={busy} onClick={submit}>Zbanuj</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
