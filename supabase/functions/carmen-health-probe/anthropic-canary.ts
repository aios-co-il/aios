/**
 * Whether the health probe should spend a billed Anthropic call on its quota canary. The llm
 * integration may still hold an Anthropic key that no brain uses, and then a failing canary
 * only alerts about a key nobody depends on (aios#1769), so the canary runs only while an
 * active brain route or connection is on Anthropic.
 */
import type { DbClient } from "../_shared/supabase-clients.ts";

/** The llm settings' Anthropic key when a brain uses Anthropic; otherwise null. */
export async function anthropicCanaryKey(
  sb: DbClient,
  settings: Record<string, unknown>,
): Promise<string | null> {
  const key =
    typeof settings.anthropic_api_key === "string"
      ? settings.anthropic_api_key.trim()
      : "";
  if (!key) {
    return null;
  }
  return (await anthropicInUse(sb)) ? key : null;
}

/** True when an active brain route or a brain connection runs on Anthropic. */
async function anthropicInUse(sb: DbClient): Promise<boolean> {
  const [routes, connections] = await Promise.all([
    sb
      // tenant-scope: platform-wide yes/no for the shared Anthropic key; reads only ids
      .from("agent_brain_routes")
      .select("id")
      .eq("active", true)
      .eq("provider", "anthropic")
      .limit(1),
    sb
      // tenant-scope: platform-wide yes/no for the shared Anthropic key; reads only ids
      .from("carmen_brain_connections")
      .select("id")
      .or("provider_preset.eq.anthropic,model.ilike.%claude%")
      .limit(1),
  ]);
  if (routes.error || connections.error) {
    // Unknown use keeps the canary on, as before this check.
    return true;
  }
  return (routes.data ?? []).length + (connections.data ?? []).length > 0;
}
