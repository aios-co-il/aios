// The tenant's whatsapp_groups row for a group message: created on first
// sight, renamed while it still carries a placeholder or a sender's name.
import { propagateWhatsappGroupInviteLink } from "../../_shared/whatsapp-groups.ts";
import { fetchGroupData } from "../green-api/api.ts";
import type { WebhookCall } from "../request/webhook-call.ts";
import { createGroup } from "./create-group.ts";

type ExistingGroup = {
  id: string;
  is_blocked: boolean | null;
  group_name: string | null;
};

/** The group's id and whether the group row is blocked. */
export async function ensureGroup(
  call: WebhookCall,
  groupChatId: string,
): Promise<{ groupId: string; groupIsBlocked: boolean }> {
  const { data: existingGroup } = await call.supabaseClient
    .from("whatsapp_groups")
    .select("id, is_blocked, group_name")
    .eq("tenant_id", call.tenantId)
    .eq("group_chat_id", groupChatId)
    .maybeSingle();

  const groupIsBlocked = existingGroup?.is_blocked || false;
  if (!existingGroup?.id) {
    return { groupId: await createGroup(call, groupChatId), groupIsBlocked };
  }

  await refreshGroupName(call, existingGroup, groupChatId);
  return { groupId: existingGroup.id, groupIsBlocked };
}

/**
 * Replaces a placeholder name ("קבוצה 1234") or one that looks like a sender
 * (emoji, two words or fewer) with the real WhatsApp subject, and stores the
 * invite link Green API returns.
 */
async function refreshGroupName(
  call: WebhookCall,
  existingGroup: ExistingGroup,
  groupChatId: string,
): Promise<void> {
  const { supabaseClient, instanceId, apiToken } = call;
  const currentName = existingGroup.group_name || "";
  const looksLikePlaceholder = currentName.startsWith("קבוצה ");
  const looksLikeSenderName =
    /🌴|📱|👤/.test(currentName) || currentName.split(" ").length <= 2;
  if (!(looksLikePlaceholder || looksLikeSenderName)) {
    return;
  }

  const groupApiData = await fetchGroupData(instanceId, apiToken, groupChatId);
  const updateFields: { group_name?: string; invite_link?: string } = {};
  if (groupApiData.name && groupApiData.name !== currentName) {
    updateFields.group_name = groupApiData.name;
  }
  if (groupApiData.inviteLink) {
    updateFields.invite_link = groupApiData.inviteLink;
  }
  if (Object.keys(updateFields).length === 0) {
    return;
  }

  await supabaseClient
    .from("whatsapp_groups")
    .update(updateFields)
    .eq("id", existingGroup.id);
  if (updateFields.invite_link) {
    await propagateWhatsappGroupInviteLink(
      supabaseClient,
      groupChatId,
      updateFields.invite_link,
    );
  }
}
