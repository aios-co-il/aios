// A group automation carries the group's invite link: the stored one, a
// sibling tenant's, or one fetched from Green API and then stored.
import {
  propagateWhatsappGroupInviteLink,
  resolveWhatsappGroupInviteLink,
} from "../../_shared/whatsapp-groups.ts";
import { fetchGroupData, fetchGroupInviteLink } from "../green-api/api.ts";
import type { WebhookCall } from "../request/webhook-call.ts";

export type GroupRecord = {
  group_name: string | null;
  group_chat_id: string | null;
  invite_link: string | null;
} | null;

/**
 * The group's invite link: from the database first, then getGroupData, then
 * getGroupInviteLink. A fetched link is stored on the group and its siblings.
 */
export async function groupInviteLink(
  call: WebhookCall,
  groupId: string,
  groupRecord: GroupRecord,
): Promise<string | null> {
  const { supabaseClient, instanceId, apiToken } = call;
  const cached = await resolveWhatsappGroupInviteLink(
    supabaseClient,
    groupRecord?.group_chat_id,
    groupRecord?.invite_link,
  );
  if (cached || !instanceId || !apiToken || !groupRecord?.group_chat_id) {
    return cached;
  }

  const groupChatId = groupRecord.group_chat_id;
  const fetched =
    (await fetchGroupData(instanceId, apiToken, groupChatId)).inviteLink ||
    (await fetchGroupInviteLink(instanceId, apiToken, groupChatId));

  if (fetched) {
    await supabaseClient
      .from("whatsapp_groups")
      .update({ invite_link: fetched })
      .eq("id", groupId);
    await propagateWhatsappGroupInviteLink(
      supabaseClient,
      groupChatId,
      fetched,
    );
  }
  return fetched;
}
