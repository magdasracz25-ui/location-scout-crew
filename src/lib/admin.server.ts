import type { SupabaseClient } from "@supabase/supabase-js";

export const OWNER_EMAIL = "owner@urbexpolska.pl";
export const OWNER_LOGIN = "Owner";
export const OWNER_LOGIN_ALIASES = [OWNER_LOGIN, "admin", "administrator"];

export async function getAdminClient() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export async function assertOwner(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "owner")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Tylko właściciel może wykonać tę akcję.");
}

export async function assertStaff(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .in("role", ["owner", "admin"]);
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("Brak uprawnień moderacyjnych.");
}

/** durationMinutes null = permanent; banned=false lifts the ban. */
export async function applyBan(userId: string, banned: boolean, reason: string | null, durationMinutes: number | null) {
  const admin = await getAdminClient();
  const until = banned && durationMinutes ? new Date(Date.now() + durationMinutes * 60_000).toISOString() : null;
  const { error } = await admin.from("profiles").update({ banned, ban_reason: banned ? reason : null, banned_until: until }).eq("id", userId);
  if (error) throw new Error(error.message);
  const { error: authError } = await admin.auth.admin.updateUserById(userId, {
    ban_duration: banned ? (durationMinutes ? `${durationMinutes}m` : "876000h") : "none",
  });
  if (authError) throw new Error(authError.message);
}
