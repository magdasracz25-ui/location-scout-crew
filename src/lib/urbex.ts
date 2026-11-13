export const OWNER_LOGIN = "Owner";
export const OWNER_EMAIL = "owner@urbexpolska.pl";
export const OWNER_LOGIN_ALIASES = [OWNER_LOGIN, "admin", "administrator"];

export const DANGER_OPTIONS = [
  "Zawalający się strop",
  "Dziury w podłodze",
  "Azbest",
  "Ochrona / monitoring",
  "Psy",
  "Otwarte szyby i studzienki",
  "Ostre metale i szkło",
  "Brak światła",
  "Wysokość",
  "Skażenie chemiczne",
  "Mieszkańcy / squat",
  "Zalane piwnice",
];

export function photoUrl(path: string) {
  return `/api/public/photo/${path}`;
}

export function formatDate(value: string) {
  return new Date(value).toLocaleDateString("pl-PL", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(value: string) {
  return new Date(value).toLocaleString("pl-PL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const SUPPORT_DISCORD_URL = "https://discord.gg/DjCrNp5uDx";

export function isBanActive(p: { banned?: boolean | null; banned_until?: string | null } | null | undefined, now = Date.now()) {
  if (!p?.banned) return false;
  return !p.banned_until || new Date(p.banned_until).getTime() > now;
}
