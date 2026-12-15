import type { FbDb, FbPage } from "../context.ts";
import type { TakenState } from "./state.ts";
import { reconnectSettings } from "../reconnect-settings.ts";
import { requireToken, tokenExpiresAt } from "./tokens.ts";

/**
 * Saves the user's own Facebook connection for the tenant, updating their
 * earlier one; false when the lookup or save failed (logged).
 */
export async function saveConnection(
  supabase: FbDb,
  stored: TakenState,
  finalToken: string | undefined,
  finalExpiry: number | undefined,
  allPages: Array<FbPage>,
): Promise<boolean> {
  const { tenantId } = stored;
  const { user_id, integration_type } = stored.value;

  // Scoped by user_id, so a per-user connection never overwrites a shared/mirror row owned by someone else.
  let existingIntQuery = supabase
    .from("tenant_integrations")
    .select("id, settings, updated_at")
    .eq("tenant_id", tenantId)
    .eq("integration_type", integration_type)
    .is("shared_from_integration_id", null);
  existingIntQuery = user_id
    ? existingIntQuery.eq("user_id", user_id)
    : existingIntQuery.is("user_id", null);
  const { data: existingInt, error: existingIntError } =
    await existingIntQuery.maybeSingle();
  if (existingIntError) {
    console.error("Facebook reconnect lookup failed:", existingIntError);
    return false;
  }

  const token = requireToken(finalToken);
  const integrationData = {
    tenant_id: tenantId,
    user_id: user_id || null,
    integration_type,
    api_key: token,
    api_token_last_4: token.slice(-4),
    is_active: true,
    settings: reconnectSettings(
      existingInt?.settings ?? null,
      allPages,
      tokenExpiresAt(finalExpiry),
    ),
    updated_at: new Date().toISOString(),
  };

  // The updated_at check keeps a settings change saved during the
  // reconnect (e.g. a new form mapping) from being overwritten.
  const { data: saved, error: saveError } = existingInt
    ? await supabase
        .from("tenant_integrations")
        .update(integrationData)
        .eq("id", existingInt.id)
        .eq("updated_at", existingInt.updated_at)
        .select("id")
    : await supabase
        .from("tenant_integrations")
        .insert(integrationData)
        .select("id");
  if (saveError || !saved || saved.length === 0) {
    console.error("Facebook connection save failed:", saveError);
    return false;
  }
  return true;
}
