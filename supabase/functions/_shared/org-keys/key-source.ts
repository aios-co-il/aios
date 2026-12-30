/**
 * Whose AI keys an org runs on (`org_ai_keys`): the one switch that the app, WhatsApp, the chat
 * and the agents all read. "aios": AIOS's own keys, and AIOS pays. "org": the org's own keys,
 * and AIOS's never stand in, not even for one that is missing. Null: nobody chose yet, so each
 * path keeps the keys it used before the switch.
 */
import type { DbClient } from "../supabase-clients.ts";

export type KeySource = "aios" | "org";

/** The org's choice. Throws on a failed read, so nothing runs on the wrong keys. */
export async function orgKeySource(
  db: Pick<DbClient, "from">,
  tenantId: string,
): Promise<KeySource | null> {
  const { data, error } = await db
    .from("org_ai_keys")
    .select("key_source")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    throw new Error(`org key source read failed: ${error.message}`);
  }
  const source = data?.key_source;
  return source === "aios" || source === "org" ? source : null;
}
