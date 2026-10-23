import type { SupabaseClient } from "@supabase/supabase-js";

export const OWNER_EMAIL = "owner@urbexpolska.pl";
export const OWNER_LOGIN = "Owner";
export const OWNER_LOGIN_ALIASES = [OWNER_LOGIN, "admin", "administrator"];
const OWNER_PASSWORD = "Filipopasopas123";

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

export async function ensureOwnerAccount() {
  const admin = await getAdminClient();

  const { data: existing } = await admin
    .from("profiles")
    .select("id")
    .eq("username", OWNER_LOGIN)
    .maybeSingle();

  let ownerId = existing?.id as string | undefined;

  if (!ownerId) {
    const { data, error } = await admin.auth.admin.createUser({
      email: OWNER_EMAIL,
      password: OWNER_PASSWORD,
      email_confirm: true,
      user_metadata: { username: OWNER_LOGIN },
    });
    if (error && !error.message.toLowerCase().includes("already")) {
      throw new Error(error.message);
    }
    ownerId = data?.user?.id;
    if (!ownerId) {
      const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
      ownerId = list?.users.find((user) => user.email === OWNER_EMAIL)?.id;
    }
  }

  if (!ownerId) throw new Error("Nie udało się utworzyć konta właściciela.");

  await admin.from("profiles").upsert(
    { id: ownerId, username: OWNER_LOGIN, bio: "Założyciel portalu Urbex Polska." },
    { onConflict: "id" },
  );
  await admin.from("user_roles").upsert({ user_id: ownerId, role: "owner" }, { onConflict: "user_id,role" });

  const { data: badge } = await admin
    .from("badges")
    .select("id")
    .eq("name", "Legenda platformy")
    .maybeSingle();
  if (badge) {
    await admin
      .from("user_badges")
      .upsert({ user_id: ownerId, badge_id: badge.id, awarded_by: ownerId }, { onConflict: "user_id,badge_id" });
  }

  return { ownerId };
}
