import { createFileRoute } from "@tanstack/react-router";

import { PageShell } from "@/components/SignInPrompt";

export const Route = createFileRoute("/_authenticated/panel")({
  head: () => ({
    meta: [
      { title: "Panel moderacji – Urbex Polska" },
      { name: "description", content: "Panel moderatorów Urbex Polska." },
      { property: "og:title", content: "Panel moderacji – Urbex Polska" },
      { property: "og:description", content: "Zatwierdzanie miejsc i zgłoszeń." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <PageShell>
      <h1 className="stencil text-3xl">Panel</h1>
      <p className="mt-2 text-sm text-muted-foreground">Panel moderacji jest w przygotowaniu.</p>
    </PageShell>
  ),
});
