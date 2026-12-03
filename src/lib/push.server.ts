import { VAPID_PUBLIC_KEY } from "./push";

const b64u = (b: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));

let keyPromise: Promise<CryptoKey> | null = null;
function signingKey() {
  const d = process.env["VAPID_PRIVATE_D"];
  if (!d) throw new Error("VAPID_PRIVATE_D is not configured");
  const raw = fromB64u(VAPID_PUBLIC_KEY);
  keyPromise ??= crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", d, x: b64u(raw.slice(1, 33)), y: b64u(raw.slice(33, 65)), ext: true },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  return keyPromise;
}

async function vapidJwt(audience: string) {
  const enc = new TextEncoder();
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64u(enc.encode(JSON.stringify({ aud: audience, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://nullzone.lovable.app" })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, await signingKey(), enc.encode(`${head}.${body}`));
  return `${head}.${body}.${b64u(sig)}`;
}

/** Sends a payload-less Web Push to every device of the given users; removes expired devices. */
export async function pushToUsers(userIds: string[]) {
  if (!userIds.length) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("push_subscriptions").select("id, endpoint").in("user_id", userIds);
  await Promise.all(
    (data ?? []).map(async (s) => {
      try {
        const jwt = await vapidJwt(new URL(s.endpoint).origin);
        const res = await fetch(s.endpoint, { method: "POST", headers: { TTL: "86400", Urgency: "high", Authorization: `vapid t=${jwt}, k=${VAPID_PUBLIC_KEY}`, "Content-Length": "0" } });
        if (res.status === 404 || res.status === 410) await supabaseAdmin.from("push_subscriptions").delete().eq("id", s.id);
        else if (!res.ok) console.error(`push failed [${res.status}]: ${await res.text()}`);
      } catch (e) {
        console.error("push error", e);
      }
    }),
  );
}
