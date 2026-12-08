import type { DbClient } from "../../_shared/supabase-clients.ts";

// ─── Tool router (embedding-backed) ───
// Carmen has ~140 tools; sending all of them every request wastes tokens,
// dilutes tool selection, and collides with OpenAI's 128-tool cap. The router
// embeds the user's message and keeps only the most relevant tools plus an
// always-on core set, so each request carries a small, focused toolset. Fully
// best-effort: any failure falls back to the full set (capToolsForTarget stays
// as the final backstop for OpenAI's limit).
// Reflex tools Carmen must always be able to reach regardless of the message.

/** Meta requests one live campaign read may spend: campaigns, ad sets and day insights, paged. */

/**
 * Tenants whose rows a tool may read without its own agency filter: only the
 * caller's tenant. A share (agency_tenant_access) opens one agency of the
 * source tenant, never the whole tenant, so tools that serve shared agencies
 * read the share rows themselves (client-card-scope, status-scope). Widening
 * this list leaked a partner tenant's pulse, clients and memory to Carmen.
 */
export async function getAccessibleTenantIds(
  _supabase: DbClient,
  tenantId: string,
): Promise<Array<string>> {
  return [tenantId];
}
