// The tenant a file send belongs to, and the group chat it may go to, read
// with the caller's own client so row-level security applies.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { UploadFields } from "./read-upload.ts";

export type SendTenant = {
  tenantId: string | null;
  groupChatId: string | undefined;
};

/**
 * The body's tenant, else the client's or lead's; the group's chat id
 * whenever a group is named, read within that tenant when it is known (with
 * none, the group's tenant fills the gap); last, the user's active tenant.
 */
export async function resolveSendTenant(
  client: DbClient,
  userId: string,
  fields: UploadFields,
): Promise<SendTenant> {
  let tenantId = fields.tenantId;
  let groupChatId: string | undefined;
  if (!tenantId && fields.clientId) {
    const { data } = await client
      .from("clients")
      .select("tenant_id")
      .eq("id", fields.clientId)
      .single();
    tenantId = data?.tenant_id ?? null;
  } else if (!tenantId && fields.leadId) {
    const { data } = await client
      .from("leads")
      .select("tenant_id")
      .eq("id", fields.leadId)
      .single();
    tenantId = data?.tenant_id ?? null;
  }
  if (fields.groupId) {
    let query = client
      .from("whatsapp_groups")
      .select("tenant_id, group_chat_id")
      .eq("id", fields.groupId);
    if (tenantId) {
      // A known tenant sends only to its own groups.
      query = query.eq("tenant_id", tenantId);
    }
    const { data: group } = await query.maybeSingle();
    tenantId = tenantId || group?.tenant_id || null;
    groupChatId = group?.group_chat_id || undefined;
  }
  if (!tenantId) {
    const { data } = await client
      .from("user_active_tenant")
      .select("tenant_id")
      .eq("user_id", userId)
      .single();
    tenantId = data?.tenant_id ?? null;
  }
  return { tenantId, groupChatId };
}
