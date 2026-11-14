import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import logoAsset from "@/assets/nullzone-logo.jpg.asset.json";

import { PageShell } from "@/components/SignInPrompt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { ensureOwner, getBanInfo } from "@/lib/admin.functions";
import { BanNotice } from "@/components/BanNotice";
import { OWNER_EMAIL, OWNER_LOGIN, OWNER_LOGIN_ALIASES } from "@/lib/urbex";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Logowanie i rejestracja – NullZone" },
      { name: "description", content: "Załóż konto w NullZone, aby dodawać miejsca i komentarze." },
      { property: "og:title", content: "Logowanie i rejestracja – NullZone" },
      { property: "og:description", content: "Dołącz do społeczności eksploratorów NullZone." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [reg, setReg] = useState({ username: "", email: "", password: "" });
  const [sent, setSent] = useState(false);
  const [ban, setBan] = useState<{ reason: string | null; until: string | null } | null>(null);

  useEffect(() => {
    const stored = sessionStorage.getItem("urbex-ban");
    if (stored) { try { setBan(JSON.parse(stored)); } catch { /* ignore */ } sessionStorage.removeItem("urbex-ban"); }
  }, []);

  async function socialLogin(provider: "google" | "apple") {
    setBusy(true);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
      if (result.error) throw result.error;
      if (result.redirected) return;
      toast.success("Zalogowano!");
      navigate({ to: "/" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Nie udało się zalogować");
    } finally {
      setBusy(false);
    }
  }

  async function onLogin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      let email = login.trim();
      if (OWNER_LOGIN_ALIASES.some((alias) => alias.toLowerCase() === email.toLowerCase())) {
        await ensureOwner();
        email = OWNER_EMAIL;
      }
      setBan(null);
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error && /banned/i.test(error.message)) {
        const info = await getBanInfo({ data: { email } }).catch(() => null);
        setBan(info ?? { reason: null, until: null });
        return;
      }
      if (error) throw error;
      toast.success("Zalogowano!");
      navigate({ to: "/" });
    } catch (err) {
      toast.error(err instanceof Error ? translate(err.message) : "Błąd logowania");
    } finally {
      setBusy(false);
    }
  }

  async function onRegister(e: React.FormEvent) {
    e.preventDefault();
    if (reg.username.trim().length < 3) {
      toast.error("Nazwa użytkownika musi mieć min. 3 znaki");
      return;
    }
    if (OWNER_LOGIN_ALIASES.some((alias) => alias.toLowerCase() === reg.username.trim().toLowerCase())) {
      toast.error("Ta nazwa jest zarezerwowana");
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: reg.email.trim(),
        password: reg.password,
        options: {
          emailRedirectTo: window.location.origin,
          data: { username: reg.username.trim() },
        },
      });
      if (error) throw error;
      if (data.session) {
        navigate({ to: "/" });
      } else {
        setSent(true);
      }
    } catch (err) {
      toast.error(err instanceof Error ? translate(err.message) : "Błąd rejestracji");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageShell>
      <div className="mx-auto max-w-md">
        <img src={logoAsset.url} alt="Logo NullZone" width={144} height={144} className="mx-auto mb-4 h-36 w-36 rounded-sm object-contain" />
        <h1 className="stencil mb-6 text-center text-3xl">NullZone</h1>
        {ban ? <BanNotice reason={ban.reason} until={ban.until} /> : null}
        <Tabs defaultValue="login" className="panel p-5">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="login">Logowanie</TabsTrigger>
            <TabsTrigger value="register">Rejestracja</TabsTrigger>
          </TabsList>
          <TabsContent value="login">
            <form onSubmit={onLogin} className="space-y-4 pt-4">
              <div className="space-y-1.5">
                <Label htmlFor="login">E-mail lub login</Label>
                <Input id="login" required value={login} onChange={(e) => setLogin(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pass">Hasło</Label>
                <Input
                  id="pass"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Logowanie…" : "Zaloguj"}
              </Button>
            </form>
          </TabsContent>
          <TabsContent value="register">
            {sent ? (
              <p className="pt-4 text-sm">
                Sprawdź skrzynkę e-mail i kliknij link potwierdzający, aby aktywować konto.
              </p>
            ) : (
              <form onSubmit={onRegister} className="space-y-4 pt-4">
                <div className="space-y-1.5">
                  <Label htmlFor="u">Nazwa użytkownika</Label>
                  <Input
                    id="u"
                    required
                    maxLength={30}
                    value={reg.username}
                    onChange={(e) => setReg({ ...reg, username: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="e">E-mail</Label>
                  <Input
                    id="e"
                    type="email"
                    required
                    value={reg.email}
                    onChange={(e) => setReg({ ...reg, email: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="p">Hasło (min. 6 znaków)</Label>
                  <Input
                    id="p"
                    type="password"
                    required
                    minLength={6}
                    value={reg.password}
                    onChange={(e) => setReg({ ...reg, password: e.target.value })}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? "Tworzenie konta…" : "Załóż konto"}
                </Button>
              </form>
            )}
          </TabsContent>
        </Tabs>
        <div className="mt-5 grid gap-3">
          <Button variant="outline" disabled={busy} onClick={() => socialLogin("google")}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-current"><path d="M21.6 12.2c0-.7-.1-1.4-.2-2.1H12v4h5.4a4.6 4.6 0 0 1-2 3v2.6h3.4c2-1.9 2.8-4.5 2.8-7.5ZM12 22c2.7 0 5-.9 6.7-2.4l-3.4-2.6c-.9.6-2 .9-3.3.9-2.6 0-4.8-1.8-5.6-4.2H2.9v2.7A10 10 0 0 0 12 22ZM6.4 13.7a6 6 0 0 1 0-3.4V7.6H2.9a10 10 0 0 0 0 8.8l3.5-2.7ZM12 6.1c1.5 0 2.8.5 3.9 1.5l2.9-2.9A9.8 9.8 0 0 0 12 2a10 10 0 0 0-9.1 5.6l3.5 2.7C7.2 7.9 9.4 6.1 12 6.1Z" /></svg>
            Kontynuuj z Google
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => socialLogin("apple")}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-current"><path d="M16.7 12.8c0-2 1.6-3 1.7-3.1-1-1.4-2.5-1.6-3-1.6-1.3-.2-2.6.8-3.3.8-.7 0-1.7-.8-2.8-.7-1.5 0-2.9.9-3.7 2.2-1.6 2.7-.4 6.7 1.2 8.9.7 1.1 1.6 2.2 2.7 2.1 1.1 0 1.5-.7 2.9-.7 1.3 0 1.7.7 2.9.7s2-1.1 2.7-2.1c.8-1.2 1.2-2.4 1.2-2.5-.1 0-2.5-1-2.5-4ZM14.5 6.7c.6-.8 1.1-1.8 1-2.9-.9 0-2 .6-2.7 1.4-.6.7-1.2 1.8-1 2.8 1 .1 2.1-.5 2.7-1.3Z" /></svg>
            Kontynuuj z Apple
          </Button>
        </div>
      </div>
    </PageShell>
  );
}

function translate(msg: string) {
  if (/invalid login/i.test(msg)) return "Nieprawidłowy e-mail lub hasło";
  if (/not confirmed/i.test(msg)) return "Potwierdź najpierw adres e-mail";
  if (/already registered/i.test(msg)) return "Ten e-mail jest już zarejestrowany";
  return msg;
}
