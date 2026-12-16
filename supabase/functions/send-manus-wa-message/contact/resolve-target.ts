// send-manus-wa-message: the tenant a send belongs to and, for a group, its
// chat id. Read with the caller's client, so a user sees only what RLS shows.
import type { Caller } from "../request/caller.ts";
import type { SendRequest } from "../request/send-request.ts";

export type Target = { tenantId?: string; groupChatId?: string };

/**
 * The named tenant, else the client's or lead's, else the group's, else the
 * user's active tenant. A group always gives its chat id.
 */
export async function resolveTarget(
  db: Caller["entityClient"],
  body: SendRequest,
  userId: string,
): Promise<Target> {
  let tenantId = body.tenantId || (await contactTenant(db, body));
  let groupChatId: string | undefined;
  if (body.groupId) {
    const { data: group } = await db
      .from("whatsapp_groups")
      .select("tenant_id, group_chat_id")
      .eq("id", body.groupId)
      .single();
    if (!tenantId) {
      tenantId = group?.tenant_id;
    }
    groupChatId = group?.group_chat_id;
  }
  if (!tenantId) {
    const { data } = await db
      .from("user_active_tenant")
      .select("tenant_id")
      .eq("user_id", userId)
      .single();
    tenantId = data?.tenant_id;
  }
  return { tenantId, groupChatId };
}

/** The tenant of the client the body names, else of its lead. */
async function contactTenant(
  db: Caller["entityClient"],
  body: SendRequest,
): Promise<string | undefined> {
  if (body.clientId) {
    const { data } = await db
      .from("clients")
      .select("tenant_id")
      .eq("id", body.clientId)
      .single();
    return data?.tenant_id;
  }
  if (body.leadId) {
    const { data } = await db
      .from("leads")
      .select("tenant_id")
      .eq("id", body.leadId)
      .single();
    return data?.tenant_id;
  }
  return undefined;
}
