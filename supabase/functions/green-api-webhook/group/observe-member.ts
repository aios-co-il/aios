// A participant of a group in Carmen's Manus catalog is recorded as a member,
// so Carmen knows who is in her groups. Green never invokes Carmen for a group
// while Manus is active; it only enriches the member list.
import {
  isCarmenManusGroup,
  observeManusGroupMember,
} from "../../_shared/carmen-observe-group-member.ts";
import type { WebhookCall } from "../request/webhook-call.ts";

/** Records the sender as a member of a Manus-catalog group; never throws. */
export async function observeGroupMember(
  call: WebhookCall,
  group: { groupId: string; groupChatId: string },
  participantPhone: string,
  whatsappName: string | null,
): Promise<void> {
  const { supabaseClient, tenantId } = call;
  const { groupId, groupChatId } = group;
  try {
    const manusGroup = await isCarmenManusGroup(
      supabaseClient,
      tenantId,
      groupId,
      groupChatId,
    );
    if (manusGroup) {
      const observed = await observeManusGroupMember(supabaseClient, {
        tenantId,
        groupId,
        groupChatId,
        phone: participantPhone,
        whatsappName,
        source: "green_api_enrichment",
      });
      console.log("[green-api group] manus member observed", observed);
    }
  } catch (observeErr) {
    console.warn(
      "[green-api group] member observe failed (non-fatal):",
      observeErr,
    );
  }
}
