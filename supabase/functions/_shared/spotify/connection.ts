/**
 * A user's Spotify sign-in, kept as their own tenant_integrations row (integration_type
 * "spotify", one per org and user). The refresh token sits in api_key, which signed-in clients
 * cannot read; settings holds no secret. Every read and write filters by the trusted org and user.
 * settings.state_nonce is the one-time nonce of the latest sign-in link; the callback spends it.
 */
import type { DbClient } from "../supabase-clients.ts";
import { timingSafeEqualStr } from "../timing-safe-equal.ts";

const TYPE = "spotify";

type Owner = { tenantId: string; userId: string };
type Settings = Record<string, unknown>;

async function readRow(db: DbClient, owner: Owner) {
  const { data, error } = await db
    .from("tenant_integrations")
    .select("id, settings")
    .eq("tenant_id", owner.tenantId)
    .eq("user_id", owner.userId)
    .eq("integration_type", TYPE)
    .maybeSingle();
  if (error) {
    throw new Error(`spotify connection read failed: ${error.message}`);
  }
  return data
    ? { id: data.id, settings: (data.settings ?? {}) as Settings }
    : null;
}

/**
 * Saves the nonce of a new sign-in link on this user's row (a new row stays inactive), so only
 * the latest link works. An existing sign-in keeps working until the new one replaces it.
 */
export async function saveSpotifyStateNonce(
  db: DbClient,
  owner: Owner,
  nonce: string,
): Promise<void> {
  const existing = await readRow(db, owner);
  const { error } = existing
    ? await db
        .from("tenant_integrations")
        .update({ settings: { ...existing.settings, state_nonce: nonce } })
        .eq("id", existing.id)
        .eq("tenant_id", owner.tenantId)
    : await db.from("tenant_integrations").insert({
        tenant_id: owner.tenantId,
        user_id: owner.userId,
        integration_type: TYPE,
        is_active: false,
        display_name: "Spotify",
        connection_visibility: "private",
        settings: { state_nonce: nonce },
      });
  if (error) {
    throw new Error(`spotify link save failed: ${error.message}`);
  }
}

/**
 * Spends the nonce of a sign-in link: true only for the first callback with the latest link.
 * The update matches the stored nonce, so two callbacks racing with one link cannot both pass.
 */
export async function spendSpotifyStateNonce(
  db: DbClient,
  owner: Owner,
  nonce: string,
): Promise<boolean> {
  const existing = await readRow(db, owner);
  const stored = existing?.settings.state_nonce;
  if (
    !existing ||
    typeof stored !== "string" ||
    !timingSafeEqualStr(stored, nonce)
  ) {
    return false;
  }
  const rest = { ...existing.settings };
  delete rest.state_nonce;
  const { data, error } = await db
    .from("tenant_integrations")
    .update({ settings: rest })
    .eq("id", existing.id)
    .eq("tenant_id", owner.tenantId)
    .eq("settings->>state_nonce", nonce)
    .select("id");
  if (error) {
    throw new Error(`spotify link check failed: ${error.message}`);
  }
  return (data ?? []).length === 1;
}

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
  owner: Owner,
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
  const existing = await readRow(db, owner);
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
