import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Inbox, Plus, Shield, Trophy, User } from "lucide-react";

import logoAsset from "@/assets/nullzone-logo.jpg.asset.json";

import { Button } from "@/components/ui/button";
import { useMe } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

export function Header() {
  const { userId, profile, isStaff } = useMe();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/", replace: true });
  }

  return (
    <header className="sticky top-0 z-[500] border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-3 px-4">
        <Link to="/" className="mr-auto flex shrink-0 items-center gap-2" aria-label="NullZone — mapa miejsc">
          <img src={logoAsset.url} alt="Logo NullZone" width={48} height={48} className="h-12 w-12 shrink-0 rounded-sm object-contain" />
          <span className="stencil text-lg leading-none">
            NullZone
          </span>
        </Link>

        <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
          <Link to="/ranking">
            <Trophy className="h-4 w-4" /> Ranking
          </Link>
        </Button>

        {isStaff ? (
          <Button asChild variant="ghost" size="sm">
            <Link to="/panel">
              <Shield className="h-4 w-4" /> Panel
            </Link>
          </Button>
        ) : null}

        {userId ? (
          <>
            <Button asChild variant="ghost" size="sm">
              <Link to="/skrzynka">
                <Inbox className="h-4 w-4" />
                <span className="hidden sm:inline">Skrzynka</span>
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/profil/$id" params={{ id: userId }}>
                <User className="h-4 w-4" />
                <span className="hidden sm:inline">{profile?.username ?? "Profil"}</span>
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/dodaj">
                <Plus className="h-4 w-4" /> Dodaj miejsce
              </Link>
            </Button>
            <Button variant="outline" size="sm" onClick={signOut}>
              Wyloguj
            </Button>
          </>
        ) : (
          <Button asChild size="sm">
            <Link to="/auth">Zaloguj / Rejestracja</Link>
          </Button>
        )}
      </div>
    </header>
  );
}
