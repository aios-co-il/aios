/** The daily limits of an org that runs on AIOS's keys (`org_ai_keys`), for the app chat and read-aloud. */
import type { DbClient } from "../supabase-clients.ts";

/** Takes one use for today; false when the org's limit is used up. Throws when it can't be counted. */
export async function claimAiosKeyUse(
  db: Pick<DbClient, "rpc">,
  tenantId: string,
  use: "chat" | "speech",
): Promise<boolean> {
  const { data, error } = await db.rpc("claim_org_ai_key_use", {
    p_tenant_id: tenantId,
    p_use: use,
  });
  if (error) {
    throw new Error(`daily use claim failed: ${error.message}`);
  }
  return data === true;
}

/** Whether the org's app chat on AIOS's keys has a daily limit. */
export async function chatIsLimited(
  db: Pick<DbClient, "from">,
  tenantId: string,
): Promise<boolean> {
  const { data, error } = await db
    .from("org_ai_keys")
    .select("key_source, chats_per_day")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    throw new Error(`chat limit read failed: ${error.message}`);
  }
  return data?.key_source === "aios" && data.chats_per_day !== null;
}
