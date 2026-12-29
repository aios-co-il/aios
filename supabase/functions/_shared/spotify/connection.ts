/**
 * A user's Spotify sign-in, kept as their own tenant_integrations row (integration_type
 * "spotify", one per org and user). The refresh token sits in api_key, which signed-in clients
 * cannot read; settings holds no secret. Every read and write filters by the trusted org and user.
 */
import type { DbClient } from "../supabase-clients.ts";

const TYPE = "spotify";

/** The stored refresh token of this user in this org, or null when they never signed in. */
export async function loadSpotifyRefreshToken(
  db: DbClient,
  tenantId: string,
  userId: string,
): Promise<string | null> {
  const { data, error } = await db
    .from("tenant_integrations")
    .select("api_key")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .eq("integration_type", TYPE)
    .eq("is_active", true)
    .maybeSingle();
  if (error) {
    throw new Error(`spotify connection read failed: ${error.message}`);
  }
  return data?.api_key ?? null;
}

/** Saves (or replaces) this user's sign-in in this org. */
export async function saveSpotifyConnection(
  db: DbClient,
  owner: { tenantId: string; userId: string },
  refreshToken: string,
  scope: string,
): Promise<void> {
  const row = {
    api_key: refreshToken,
    api_token_last_4: refreshToken.slice(-4),
    is_active: true,
    display_name: "Spotify",
    connection_visibility: "private",
    settings: { scope, connected_at: new Date().toISOString() },
    updated_at: new Date().toISOString(),
  };
  const { data: existing, error: readError } = await db
    .from("tenant_integrations")
    .select("id")
    .eq("tenant_id", owner.tenantId)
    .eq("user_id", owner.userId)
    .eq("integration_type", TYPE)
    .maybeSingle();
  if (readError) {
    throw new Error(`spotify connection read failed: ${readError.message}`);
  }
  const { error } = existing
    ? await db
        .from("tenant_integrations")
        .update(row)
        .eq("id", existing.id)
        .eq("tenant_id", owner.tenantId)
    : await db.from("tenant_integrations").insert({
        ...row,
        tenant_id: owner.tenantId,
        user_id: owner.userId,
        integration_type: TYPE,
      });
  if (error) {
    throw new Error(`spotify connection save failed: ${error.message}`);
  }
}
