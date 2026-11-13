import { SUPPORT_DISCORD_URL, formatDateTime } from "@/lib/urbex";

export function BanNotice({ reason, until }: { reason?: string | null; until?: string | null }) {
  return (
    <div role="alert" className="mb-5 space-y-2 rounded-md border border-destructive bg-destructive/10 p-4 text-sm">
      <p className="font-semibold text-destructive">Twoje konto jest zbanowane {until ? `do ${formatDateTime(until)}` : "na zawsze"}.</p>
      <p><span className="font-semibold">Powód:</span> {reason || "nie podano"}</p>
      <p>W razie pytań proszę o kontakt na Discord: <a href={SUPPORT_DISCORD_URL} target="_blank" rel="noreferrer" className="text-primary underline">{SUPPORT_DISCORD_URL}</a></p>
    </div>
  );
}
