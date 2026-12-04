import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Inbox, Plus, Shield, Trophy, User, MapPin, Users, MessageSquare, Menu, LogOut, FileText, Bell } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import logoAsset from "@/assets/nullzone-logo.jpg.asset.json";

import { Button } from "@/components/ui/button";
import { useMe } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/urbex";
import { CountBadge, useNotifications } from "@/hooks/useNotifications";
import { useEnablePush } from "@/hooks/usePush";
import { useLiveChat } from "@/hooks/useLiveChat";

export function Header() {
  const { userId, profile, isStaff } = useMe();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const counts = useNotifications();
  useLiveChat(userId);
  const subscribePush = useEnablePush();
  async function enablePush() {
    const r = await subscribePush();
    if (r === "ok") toast.success("Powiadomienia włączone — przyjdą nawet przy zamkniętej aplikacji");
    else if (r === "unsupported") toast.error("Ta przeglądarka nie obsługuje powiadomień. Na iPhonie dodaj NullZone do ekranu głównego i otwórz z ikony.");
    else if (r === "iframe") toast.error("Otwórz NullZone w osobnej karcie lub w aplikacji, aby włączyć powiadomienia.");
    else if (r === "denied") toast.error("Powiadomienia zablokowane — zezwól na nie w ustawieniach przeglądarki.");
    else toast.error("Nie udało się włączyć powiadomień. Spróbuj ponownie.");
  }

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/", replace: true });
  }

  return (
    <header className="sticky top-0 z-[500] border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-2 px-4">
        <div className="mr-auto flex shrink-0 items-center gap-2">
          <Link to="/" aria-label="NullZone — mapa miejsc"><img src={logoAsset.url} alt="Logo NullZone" width={48} height={48} className="h-12 w-12 shrink-0 rounded-sm object-contain" /></Link>
          <div className="flex flex-col">
            <Link to="/" className="stencil text-lg leading-none">NullZone</Link>
            <div className="flex gap-2 text-xs text-muted-foreground lg:hidden">
              <Link to="/regulamin" className="underline">Regulamin</Link>
              <button type="button" className="underline" onClick={() => setOpen((v) => !v)}>Zakładki</button>
            </div>
          </div>
        </div>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Główna nawigacja">
        <Button asChild variant="ghost" size="sm"><Link to="/miejsca"><MapPin />Miejsca</Link></Button>
        <Button asChild variant="ghost" size="sm"><Link to="/uzytkownicy"><Users />Użytkownicy</Link></Button>
        <Button asChild variant="ghost" size="sm"><Link to="/zgloszenia"><MessageSquare />Zgłoszenia</Link></Button>
        <Button asChild variant="ghost" size="sm">
          <Link to="/ranking">
            <Trophy className="h-4 w-4" /> Ranking
          </Link>
        </Button>

        {isStaff ? (
          <Button asChild variant="ghost" size="sm">
            <Link to="/panel">
              <Shield className="h-4 w-4" /> Panel<CountBadge n={counts.panel} />
            </Link>
          </Button>
        ) : null}

        {userId ? (
          <>
            <Button asChild variant="ghost" size="sm">
              <Link to="/skrzynka" aria-label="Skrzynka">
                <Inbox className="h-4 w-4" />
                <span className="hidden sm:inline">Skrzynka</span><CountBadge n={counts.inbox} />
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/profil/$id" params={{ id: userId }} aria-label="Mój profil">
                <User className="h-4 w-4" />
                <span className="max-w-24 truncate">{profile?.username ?? "Profil"}</span>
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/dodaj">
                <Plus className="h-4 w-4" /> Dodaj miejsce
              </Link>
            </Button>
            <Button variant="outline" size="icon" onClick={signOut} title="Wyloguj" aria-label="Wyloguj">
              <LogOut />
            </Button>
          </>
        ) : (
          <Button asChild size="sm">
            <Link to="/auth">Zaloguj / Rejestracja</Link>
          </Button>
        )}
        </nav>
        <Button asChild size="sm" variant="outline" className="lg:hidden"><Link to="/miejsca"><MapPin />Miejsca</Link></Button>
        <Button variant="ghost" size="icon" className="h-11 w-11 lg:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}><Menu /><CountBadge n={counts.inbox + counts.panel} /></Button>
      </div>
      {open ? <nav aria-label="Menu telefonu" className="grid max-h-[70dvh] grid-cols-2 gap-2 overflow-y-auto border-t border-border p-3 lg:hidden" onClick={() => setOpen(false)}>
        <Button asChild variant="ghost" className="h-11 justify-start"><Link to="/"><MapPin />Mapa</Link></Button>
        <Button asChild variant="ghost" className="h-11 justify-start"><Link to="/miejsca"><MapPin />Miejsca</Link></Button>
        <Button asChild variant="ghost" className="h-11 justify-start"><Link to="/uzytkownicy"><Users />Użytkownicy</Link></Button>
        <Button asChild variant="ghost" className="h-11 justify-start"><Link to="/ranking"><Trophy />Ranking</Link></Button>
        <Button asChild variant="ghost" className="h-11 justify-start"><Link to="/zgloszenia"><MessageSquare />Zgłoszenia</Link></Button>
        <Button asChild variant="ghost" className="h-11 justify-start"><Link to="/regulamin"><FileText />Regulamin</Link></Button>
        {isStaff ? <Button asChild variant="ghost" className="h-11 justify-start"><Link to="/panel"><Shield />Panel<CountBadge n={counts.panel} /></Link></Button> : null}
        {userId ? <><Button asChild variant="ghost" className="h-11 justify-start"><Link to="/profil/$id" params={{ id: userId }}><User />Profil</Link></Button><Button asChild variant="ghost" className="h-11 justify-start"><Link to="/skrzynka"><Inbox />Skrzynka<CountBadge n={counts.inbox} /></Link></Button><Button variant="ghost" className="h-11 justify-start" onClick={enablePush}><Bell />Włącz powiadomienia</Button><Button asChild className="h-11"><Link to="/dodaj"><Plus />Dodaj miejsce</Link></Button><Button variant="outline" className="h-11" onClick={signOut}><LogOut />Wyloguj</Button>{profile?.created_at ? <p className="col-span-2 text-center text-xs text-muted-foreground">Konto założone: {formatDate(profile.created_at)}</p> : null}</> : <Button asChild className="col-span-2 h-11"><Link to="/auth">Zaloguj / Rejestracja</Link></Button>}
      </nav> : null}
    </header>
  );
}
