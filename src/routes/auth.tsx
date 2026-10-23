import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { PageShell } from "@/components/SignInPrompt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { ensureOwner } from "@/lib/admin.functions";
import { OWNER_EMAIL, OWNER_LOGIN, OWNER_LOGIN_ALIASES } from "@/lib/urbex";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Logowanie i rejestracja – Urbex Polska" },
      { name: "description", content: "Załóż konto w Urbex Polska, aby dodawać miejsca i komentarze." },
      { property: "og:title", content: "Logowanie i rejestracja – Urbex Polska" },
      { property: "og:description", content: "Dołącz do społeczności eksploratorów Urbex Polska." },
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

  async function onLogin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      let email = login.trim();
      if (OWNER_LOGIN_ALIASES.some((alias) => alias.toLowerCase() === email.toLowerCase())) {
        await ensureOwner();
        email = OWNER_EMAIL;
      }
      const { error } = await supabase.auth.signInWithPassword({ email, password });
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
        <h1 className="stencil mb-6 text-center text-3xl">
          Urbex <span className="text-primary">Polska</span>
        </h1>
        <Tabs defaultValue="login" className="panel p-5">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="login">Logowanie</TabsTrigger>
            <TabsTrigger value="register">Rejestracja</TabsTrigger>
          </TabsList>
          <TabsContent value="login">
            <form onSubmit={onLogin} className="space-y-4 pt-4">
              <div className="space-y-1.5">
                <Label htmlFor="login">E-mail (lub login: Owner / admin)</Label>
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
