// send-green-api-message: the send's tenant (from the body, the client, lead
// or group it names, or the user's active tenant) and a group's chat id.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { SendRequest } from "../request/send-request.ts";

export type Target = { tenantId?: string; groupChatId?: string };

/**
 * The tenant and group chat of the send, read through `db` (the caller's own
 * view unless service role). Missing rows leave them undefined.
 */
export async function resolveTarget(
  db: DbClient,
  body: SendRequest,
  userId: string,
): Promise<Target> {
  const target = await targetOfBody(db, body);
  if (!target.tenantId) {
    const { data } = await db
      .from("user_active_tenant")
      .select("tenant_id")
      .eq("user_id", userId)
      .single();
    target.tenantId = data?.tenant_id ?? undefined;
  }
  return target;
}

/** The tenant the body gives or names, and its group's chat. */
async function targetOfBody(db: DbClient, body: SendRequest): Promise<Target> {
  const { tenantId, clientId, leadId, groupId } = body;
  if (!tenantId && clientId) {
    // tenant-scope: caller's own view (RLS) unless service role; contactMatchesTenant re-checks it
    const { data } = await db
      .from("clients")
      .select("tenant_id")
      .eq("id", clientId)
      .single();
    return { tenantId: data?.tenant_id ?? undefined };
  }
  if (!tenantId && leadId) {
    // tenant-scope: caller's own view (RLS) unless service role; contactMatchesTenant re-checks it
    const { data } = await db
      .from("leads")
      .select("tenant_id")
      .eq("id", leadId)
      .single();
    return { tenantId: data?.tenant_id ?? undefined };
  }
  if (!tenantId && groupId) {
    // tenant-scope: caller's own view (RLS) unless service role; the group gives the tenant
    const { data } = await db
      .from("whatsapp_groups")
      .select("tenant_id, group_chat_id")
      .eq("id", groupId)
      .single();
    return {
      tenantId: data?.tenant_id ?? undefined,
      groupChatId: data?.group_chat_id ?? undefined,
    };
  }
  if (groupId && tenantId) {
    // tenant-scope: caller's own view (RLS) unless service role; kept as before, no tenant filter
    const { data } = await db
      .from("whatsapp_groups")
      .select("group_chat_id")
      .eq("id", groupId)
      .single();
    return { tenantId, groupChatId: data?.group_chat_id ?? undefined };
  }
  return { tenantId };
}
