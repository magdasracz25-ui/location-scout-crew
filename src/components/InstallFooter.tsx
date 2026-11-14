import { useEffect, useState } from "react";
import { Check, Download, Share, Smartphone } from "lucide-react";

import { Button } from "@/components/ui/button";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallFooter() {
  const [platform, setPlatform] = useState<"ios" | "android" | null>(null);
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)");
    const checkInstalled = () => setInstalled(standalone.matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    const capturePrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => { setInstalled(true); setPrompt(null); setPlatform(null); };
    checkInstalled();
    standalone.addEventListener("change", checkInstalled);
    window.addEventListener("beforeinstallprompt", capturePrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      standalone.removeEventListener("change", checkInstalled);
      window.removeEventListener("beforeinstallprompt", capturePrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function installAndroid() {
    setPlatform("android");
    if (!prompt) return;
    setBusy(true);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === "accepted") setPlatform(null);
    } catch {
      setPlatform("android");
    } finally {
      setPrompt(null);
      setBusy(false);
    }
  }

  return (
    <footer className="border-t border-border bg-background px-4 py-6">
      <div className="mx-auto w-full max-w-7xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <img src="/icons/icon-192.png" alt="" width={48} height={48} className="h-12 w-12 rounded-md" />
            <h2 className="text-xl">Urbex Polska na telefon</h2>
          </div>
          {installed ? (
            <span className="flex items-center gap-2 text-sm text-success"><Check className="h-4 w-4" /> Aplikacja zainstalowana</span>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setPlatform(platform === "ios" ? null : "ios")} aria-expanded={platform === "ios"} aria-controls="phone-install-steps">
                <Smartphone /> iPhone / iOS
              </Button>
              <Button onClick={installAndroid} disabled={busy} aria-expanded={platform === "android"} aria-controls="phone-install-steps">
                <Download /> {busy ? "Instalowanie…" : "Android"}
              </Button>
            </div>
          )}
        </div>
        {platform && !installed ? (
          <div id="phone-install-steps" className="mt-5 border-t border-border pt-4 text-sm" aria-live="polite">
            <h3 className="mb-2 text-base">{platform === "ios" ? "Dodaj na ekran iPhone’a" : "Dodaj na ekran Androida"}</h3>
            <p className="mb-3 text-muted-foreground">Otwórz na telefonie: <a className="break-all text-primary underline" href="https://location-scout-crew.lovable.app">location-scout-crew.lovable.app</a></p>
            {platform === "ios" ? (
              <ol className="list-inside list-decimal space-y-2">
                <li>Otwórz stronę w Safari.</li>
                <li>Wybierz <Share className="inline h-4 w-4" aria-hidden="true" /> Udostępnij, a potem „Do ekranu początkowego”.</li>
                <li>Jeśli widzisz „Otwórz jako aplikację”, włącz tę opcję. Naciśnij „Dodaj”.</li>
              </ol>
            ) : (
              <ol className="list-inside list-decimal space-y-2">
                <li>Otwórz stronę w Chrome.</li>
                <li>Otwórz menu ⋮ i wybierz „Dodaj do ekranu głównego” lub „Zainstaluj aplikację”.</li>
                <li>Potwierdź przyciskiem „Dodaj” lub „Zainstaluj”.</li>
              </ol>
            )}
            <p className="mt-3 text-xs text-muted-foreground">Instalacja z przeglądarki, bez App Store i Google Play. Wymaga internetu.</p>
          </div>
        ) : null}
      </div>
    </footer>
  );
}