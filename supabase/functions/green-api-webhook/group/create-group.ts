// A group seen for the first time is created under its real WhatsApp name and
// invite link, fetched from Green API, and the link is copied to the same
// group under the tenant's sibling tenants.
import { propagateWhatsappGroupInviteLink } from "../../_shared/whatsapp-groups.ts";
import { fetchGroupData } from "../green-api/api.ts";
import type { WebhookCall } from "../request/webhook-call.ts";

/** Creates the tenant's whatsapp_groups row for this chat; returns its id. */
export async function createGroup(
  call: WebhookCall,
  groupChatId: string,
): Promise<string> {
  const { supabaseClient, tenantId, instanceId, apiToken } = call;
  const groupApiData = await fetchGroupData(instanceId, apiToken, groupChatId);
  const newGroupName =
    groupApiData.name || `קבוצה ${groupChatId.split("@")[0].slice(-4)}`;

  const { data: newGroup, error: groupError } = await supabaseClient
    .from("whatsapp_groups")
    .insert({
      tenant_id: tenantId,
      group_chat_id: groupChatId,
      group_name: newGroupName,
      ...(groupApiData.inviteLink
        ? { invite_link: groupApiData.inviteLink }
        : {}),
    })
    .select("id")
    .single();

  if (groupError) {
    console.error("❌ Failed to create group:", groupError);
    throw groupError;
  }

  if (groupApiData.inviteLink) {
    await propagateWhatsappGroupInviteLink(
      supabaseClient,
      groupChatId,
      groupApiData.inviteLink,
    );
  }
  return newGroup.id;
}
