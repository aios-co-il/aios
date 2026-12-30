import { claimAiosKeyUse } from "../../_shared/org-keys/daily-uses.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { LLMTarget } from "./contracts.ts";

/**
 * Counts an app chat turn that starts on AIOS's keys against the org's daily limit. Past the limit
 * it takes AIOS's models off the chain and answers false.
 */
export async function withinChatLimit(
  supabase: DbClient,
  tenantId: string,
  chain: Array<LLMTarget>,
): Promise<boolean> {
  if (
    !chain[0]?.aiosKey ||
    (await claimAiosKeyUse(supabase, tenantId, "chat"))
  ) {
    return true;
  }
  chain.splice(0, chain.length, ...chain.filter((target) => !target.aiosKey));
  return false;
}
