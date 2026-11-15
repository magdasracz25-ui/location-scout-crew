export const PROVINCES = ["dolnośląskie", "kujawsko-pomorskie", "lubelskie", "lubuskie", "łódzkie", "małopolskie", "mazowieckie", "opolskie", "podkarpackie", "podlaskie", "pomorskie", "śląskie", "świętokrzyskie", "warmińsko-mazurskie", "wielkopolskie", "zachodniopomorskie"];
export const PLACE_TYPES = ["Fabryka / przemysł", "Szpital", "Dom / willa", "Pałac / dwór", "Wojskowe", "Kolejowe", "Hotel", "Szkoła", "Inne"];

export function matchesPlace(p: { title: string; city?: string | null; province?: string | null; place_type?: string | null }, name: string, province: string, type: string) {
  const query = name.trim().toLocaleLowerCase("pl");
  return (!query || `${p.title} ${p.city ?? ""}`.toLocaleLowerCase("pl").includes(query)) && (!province || p.province === province) && (!type || p.place_type === type);
}

export function socialUrl(platform: string, raw: string | null | undefined): string | undefined {
  if (!raw?.trim()) return undefined;
  const value = raw.trim();
  const hosts: Record<string, string[]> = { TikTok: ["tiktok.com", "www.tiktok.com"], Instagram: ["instagram.com", "www.instagram.com"], Telegram: ["t.me", "telegram.me"], Discord: ["discord.gg", "discord.com"] };
  if (/^https?:\/\//i.test(value)) {
    try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password && hosts[platform]?.includes(url.hostname) ? url.href : undefined; } catch { return undefined; }
  }
  const nick = value.replace(/^@/, "");
  if (!/^[\w.]+$/.test(nick)) return undefined;
  if (platform === "TikTok") return `https://www.tiktok.com/@${encodeURIComponent(nick)}`;
  if (platform === "Instagram") return `https://www.instagram.com/${encodeURIComponent(nick)}/`;
  if (platform === "Telegram") return `https://t.me/${encodeURIComponent(nick)}`;
  // Discord usernames have no public profile URL. A numeric user ID does.
  if (platform === "Discord" && /^\d{17,20}$/.test(nick)) return `https://discord.com/users/${nick}`;
  return undefined;
}