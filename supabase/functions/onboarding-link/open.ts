import { tenantUserAccess } from "../_shared/auth/tenant-access.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The org of an open-link request (`{ open: true, tenant_id }`), or null when it is not one. */
export function openLinkTenant(body: unknown): string | null {
  const value = (body ?? {}) as { open?: unknown; tenant_id?: unknown };
  const tenantId = typeof value.tenant_id === "string" ? value.tenant_id : "";
  return value.open === true && UUID.test(tenantId) ? tenantId : null;
}

/**
 * Whether the caller may make an open link for the org: a member of it, or a super admin. An open
 * link belongs to no card, so the org is checked here instead of through a card's RLS.
 */
export async function mayMakeOpenLink(
  db: DbClient,
  tenantId: string,
  userId: string,
): Promise<boolean> {
  const access = await tenantUserAccess(db, tenantId, userId);
  return access.member || access.superAdmin;
}
