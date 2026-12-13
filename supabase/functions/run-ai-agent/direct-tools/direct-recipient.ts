// Who a send_message from Aios MCP may reach without the approval queue:
// resolve_send_recipient, the one classifier of send addresses, decides.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { resolveRecipient } from "../../_shared/client-send/recipient.ts";
import { isClientSide } from "../../_shared/client-send/rules.ts";
import type { SendRecipient } from "../../_shared/client-send/types.ts";
import { groupTargetFor, sendTargetFor } from "../chat-scope/send-target.ts";

/**
 * The recipient's display name when the call may go out at once: a lead, a
 * phone that is a lead or staff, or a group that is not a client's. Null
 * otherwise, including every contact_type "client".
 */
export async function directRecipient(
  db: DbClient,
  tenantId: string,
  args: Record<string, unknown>,
): Promise<string | null> {
  if (args.contact_type === "lead") {
    const lead = await sendTargetFor(db, "lead", args.contact_id, [tenantId]);
    if (!lead.phone) {
      return null;
    }
    const found = await resolveRecipient(db, {
      tenantId,
      channel: "whatsapp",
      address: lead.phone,
      groupId: null,
    });
    return found && isKnownPerson(found)
      ? (lead.contactName ?? lead.phone)
      : null;
  }
  if (args.contact_type === "phone") {
    const phone = String(args.contact_id || "").trim();
    const found = await resolveRecipient(db, {
      tenantId,
      channel: "whatsapp",
      address: phone,
      groupId: null,
    });
    return found && isKnownPerson(found) ? phone : null;
  }
  if (args.contact_type === "group") {
    const group = await groupTargetFor(db, args.contact_id, tenantId);
    if (!group) {
      return null;
    }
    const found = await resolveRecipient(db, {
      tenantId,
      channel: "whatsapp",
      address: group.groupChatId,
      groupId: group.groupId,
    });
    return found && !isClientSide(found) && !found.ambiguous
      ? (group.groupName ?? group.groupId)
      : null;
  }
  return null;
}

/** A lead or staff of this tenant, and not a client. */
function isKnownPerson(found: SendRecipient): boolean {
  if (isClientSide(found)) {
    return false;
  }
  return found.senderStaff || found.kind === "lead" || found.kind === "staff";
}
