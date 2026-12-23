import type { DbClient } from "../supabase-clients.ts";
import { phoneListed } from "./phones.ts";
import type { ProjectRoute } from "./route-type.ts";

export type { ProjectRoute };

/** The columns a ProjectRoute is read with. */
export const PROJECT_ROUTE_COLUMNS =
  "id, tenant_id, owner_user_id, trigger_word, aliases, label, description, cloud_session_id, claude_project_id, allowed_phones, emoji, is_default, engine, grok_webhook_url, grok_webhook_auth, grok_webhook_signature_header";

/**
 * The worker did not send into the route's session: claude.ai replaced the project's
 * coordinator, or the worker's own sign-in expired.
 */
export const SESSION_REFUSED = "the worker did not send it";

/** The active routes of this user in this org. */
export async function loadProjectRoutes(
  sb: DbClient,
  tenantId: string,
  userId: string,
): Promise<Array<ProjectRoute>> {
  const { data, error } = await sb
    .from("carmen_project_routes")
    .select(PROJECT_ROUTE_COLUMNS)
    .eq("tenant_id", tenantId)
    .eq("owner_user_id", userId)
    .eq("active", true)
    // The meeting-summary route (aios#1769) never takes chat.
    .eq("purpose", "chat")
    .order("created_at");
  if (error) {
    throw new Error(`project routes lookup: ${error.message}`);
  }
  return data ?? [];
}

/**
 * The org's active chat routes that list this phone, for its private WhatsApp chat. A failed
 * read is logged and lists none, so Carmen answers.
 */
export async function routesListing(
  sb: DbClient,
  tenantId: string,
  phone: string,
): Promise<Array<ProjectRoute>> {
  const { data, error } = await sb
    .from("carmen_project_routes")
    .select(PROJECT_ROUTE_COLUMNS)
    .eq("tenant_id", tenantId)
    .eq("active", true)
    // The meeting-summary route (aios#1769) never takes chat.
    .eq("purpose", "chat")
    .order("created_at");
  if (error) {
    console.error(
      `[project-routes] private route lookup failed: ${error.message}`,
    );
    return [];
  }
  return (data ?? []).filter((route) =>
    phoneListed(phone, route.allowed_phones),
  );
}
