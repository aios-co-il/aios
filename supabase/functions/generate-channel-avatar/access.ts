/**
 * Who may replace a channel's picture: a signed-in admin of the channel, in the
 * tenant it belongs to. The update runs with the service role, so this repeats
 * the team_channels_update policy that applies when the app saves an upload.
 */
import { refuseUnlessTenantMember } from "../_shared/auth/tenant-member-gate.ts";
import { requireAuth } from "../_shared/security.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { asUuidOrNull } from "../_shared/uuid.ts";

/** A 401 or 403 when the caller may not edit the channel, else null. Lookup errors throw. */
export async function refuseUnlessChannelAdmin(
  req: Request,
  sb: DbClient,
  target: { channelId: unknown; tenantId: unknown },
  headers: Record<string, string>,
): Promise<Response | null> {
  const auth = await requireAuth(req);
  if (!auth?.userId) {
    return refusal("Unauthorized", 401, headers);
  }
  const outsider = await refuseUnlessTenantMember(
    sb,
    target.tenantId,
    auth.userId,
    headers,
  );
  if (outsider) {
    return outsider;
  }
  const { channelId, tenantId } = target;
  if (await isAdminOfTenantChannel(sb, channelId, tenantId, auth.userId)) {
    return null;
  }
  console.warn(
    "[generate-channel-avatar] refused: not an admin of the channel",
  );
  return refusal("Forbidden", 403, headers);
}

/** Whether the channel is the tenant's and the user is one of its admins. */
async function isAdminOfTenantChannel(
  sb: DbClient,
  channelId: unknown,
  tenantId: unknown,
  userId: string,
): Promise<boolean> {
  const channel = asUuidOrNull(channelId);
  if (!channel) {
    return false;
  }
  const { data, error } = await sb
    .from("team_channels")
    .select("id")
    .eq("id", channel)
    .eq("tenant_id", String(tenantId))
    .maybeSingle();
  if (error) {
    throw new Error(`team_channels lookup failed: ${error.message}`);
  }
  if (!data) {
    return false;
  }
  const admin = await sb.rpc("is_channel_admin", {
    p_channel_id: channel,
    p_user_id: userId,
  });
  if (admin.error) {
    throw new Error(`is_channel_admin failed: ${admin.error.message}`);
  }
  return admin.data === true;
}

function refusal(
  error: string,
  status: number,
  headers: Record<string, string>,
): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}
