import { createOnboardingLink } from "../_shared/onboarding/link.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { MAX_IP_LINKS_HOUR, MAX_TENANT_LINKS_DAY } from "./limits.ts";

/** A new link's token, or why none was made. */
export type StartResult =
  | { status: "ok"; token: string }
  | { status: "ip_limit" | "daily_limit" | "no_question_set" };

const HOUR_MS = 60 * 60 * 1000;

/**
 * Opens a new open onboarding link (no card yet) in `tenantId`, the site's org that the caller
 * read from site_sites, unless the IP or the org is past its limit. The chat on that link asks the
 * visitor's name, business and phone and saves him as a lead, as on the Leads screen's open link.
 */
export async function startPublicOnboarding(
  db: DbClient,
  tenantId: string,
  ipHash: string,
  now: Date = new Date(),
): Promise<StartResult> {
  const fromIp = await countPublicLinks(
    db,
    tenantId,
    new Date(now.getTime() - HOUR_MS),
    ipHash,
  );
  if (fromIp >= MAX_IP_LINKS_HOUR) {
    return { status: "ip_limit" };
  }
  const today = await countPublicLinks(
    db,
    tenantId,
    new Date(now.getTime() - 24 * HOUR_MS),
  );
  if (today >= MAX_TENANT_LINKS_DAY) {
    return { status: "daily_limit" };
  }
  const token = await createOnboardingLink(
    db,
    tenantId,
    null,
    null,
    {},
    ipHash,
  );
  return token ? { status: "ok", token } : { status: "no_question_set" };
}

/** Public links of the org since `since`, from one IP when `ipHash` is given. */
async function countPublicLinks(
  db: DbClient,
  tenantId: string,
  since: Date,
  ipHash?: string,
): Promise<number> {
  let query = db
    .from("onboarding_links")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .not("ip_hash", "is", null)
    .gte("created_at", since.toISOString());
  if (ipHash) {
    query = query.eq("ip_hash", ipHash);
  }
  const { count, error } = await query;
  if (error) {
    throw new Error(`public link count failed: ${error.message}`);
  }
  return count ?? 0;
}
