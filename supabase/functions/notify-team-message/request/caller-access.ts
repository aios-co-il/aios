// Only a member of the channel's tenant (or a super admin) may notify the
// channel, and the request's tenantId must be the channel's own tenant, so a
// caller can never send through another tenant's WhatsApp line.
import { tenantUserAccess } from "../../_shared/auth/tenant-access.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";

/** True when the caller may notify `channelId` for `tenantId`. */
export async function mayNotifyChannel(
  db: DbClient,
  channelId: unknown,
  tenantId: unknown,
  userId: string,
): Promise<boolean> {
  // tenant-scope: the channel is read by id to learn its tenant, then checked.
  const { data: channel } = await db
    .from("team_channels")
    .select("tenant_id")
    .eq("id", String(channelId))
    .maybeSingle();
  if (!channel || channel.tenant_id !== tenantId) {
    return false;
  }
  const access = await tenantUserAccess(db, channel.tenant_id, userId);
  return access.member || access.superAdmin;
}
