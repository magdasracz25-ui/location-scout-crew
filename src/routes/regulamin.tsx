import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/SignInPrompt";

export const Route = createFileRoute("/regulamin")({
  head: () => ({ meta: [{ title: "Regulamin – NullZone" }, { name: "description", content: "Zasady korzystania z portalu NullZone i bezpiecznej eksploracji." }, { property: "og:title", content: "Regulamin – NullZone" }, { property: "og:description", content: "Zasady społeczności NullZone." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Rules,
});

const RULES = [
  "Wchodzisz do opuszczonych miejsc na własną odpowiedzialność. Zawsze sprawdzaj zagrożenia i nie eksploruj sam.",
  "Szanuj prawo i własność – nie włamuj się, nie niszcz, nie zabieraj niczego z obiektów.",
  "Dodawaj tylko własne zdjęcia. Zdjęcia otrzymują znak wodny NullZone.",
  "Nowe miejsca są sprawdzane przez moderatorów przed publikacją.",
  "Zakazane są obraźliwe komentarze, spam i udostępnianie danych osobowych innych osób.",
  "Za łamanie zasad moderator może usunąć treści lub nałożyć bana.",
  "W razie pytań pisz przez zakładkę Zgłoszenia lub na Discordzie: https://discord.gg/DjCrNp5uDx",
];

function Rules() {
  return <PageShell><h1 className="stencil mb-6 text-3xl">Regulamin</h1><ol className="list-decimal space-y-3 pl-5">{RULES.map((r) => <li key={r} className="break-words">{r}</li>)}</ol></PageShell>;
}
