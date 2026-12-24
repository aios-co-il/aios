import { newToken, sha256Hex } from "../_shared/onboarding/token.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { MAX_IP_LINKS_HOUR, MAX_TENANT_LINKS_DAY } from "./limits.ts";

/** A new link's token, or why none was made. */
export type StartResult =
  | { status: "ok"; token: string }
  | { status: "ip_limit" | "daily_limit" | "no_question_set" };

/**
 * Opens a new open onboarding link (no card yet) in `tenantId`, the site's org that the caller
 * read from site_sites, with that org's default question set. The limits and the insert run in
 * one locked database call (onboarding_claim_public_link), so a burst cannot pass them together.
 * The chat on that link asks the visitor's name, business and phone and saves a lead.
 */
export async function startPublicOnboarding(
  db: DbClient,
  tenantId: string,
  ipHash: string,
): Promise<StartResult> {
  const { data: set, error } = await db
    .from("onboarding_question_sets")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("key", "default")
    .maybeSingle();
  if (error) {
    throw new Error(`question set lookup failed: ${error.message}`);
  }
  if (!set) {
    return { status: "no_question_set" };
  }

  const token = newToken();
  const { data: status, error: claimError } = await db.rpc(
    "onboarding_claim_public_link",
    {
      p_tenant_id: tenantId,
      p_question_set_id: set.id,
      p_token_hash: await sha256Hex(token),
      p_ip_hash: ipHash,
      p_max_ip_links_hour: MAX_IP_LINKS_HOUR,
      p_max_tenant_links_day: MAX_TENANT_LINKS_DAY,
    },
  );
  if (claimError) {
    throw new Error(`public link claim failed: ${claimError.message}`);
  }
  if (status === "ok") {
    return { status: "ok", token };
  }
  if (status === "ip_limit" || status === "daily_limit") {
    return { status };
  }
  throw new Error(`public link claim returned ${String(status)}`);
}
