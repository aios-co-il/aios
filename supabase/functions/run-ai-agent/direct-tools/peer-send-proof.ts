import type { DbClient } from "../../_shared/supabase-clients.ts";
import { groupTargetFor } from "../chat-scope/send-target.ts";
import { resolveRecipient } from "../../_shared/client-send/recipient.ts";
import { isClientSide } from "../../_shared/client-send/rules.ts";

/**
 * Whether Lilo's send_message still needs the approval queue: the client-send
 * guard refuses a client-side recipient unless an approved queue row proves the
 * send (approval-proof.ts), so a direct call there would report "queued" and
 * never go out. Leads, staff and internal groups go direct. A failed lookup
 * queues, so the guard's proof is never lost.
 */
export async function peerSendNeedsProof(
  supabase: Pick<DbClient, "from" | "rpc">,
  tenantId: string,
  args: Record<string, unknown>,
): Promise<boolean> {
  try {
    if (args.contact_type === "client") {
      return true;
    }
    const address = await whatsAppAddress(supabase, tenantId, args);
    if (!address) {
      return false;
    }
    const recipient = await resolveRecipient(supabase, {
      tenantId,
      channel: "whatsapp",
      address: address.address,
      groupId: address.groupId,
    });

    return recipient !== null && isClientSide(recipient);
  } catch (e) {
    console.error("[direct_tool] peer send recipient lookup failed", e);
    return true;
  }
}

/** The WhatsApp address of a group or phone send; null for other kinds. */
async function whatsAppAddress(
  supabase: Pick<DbClient, "from">,
  tenantId: string,
  args: Record<string, unknown>,
): Promise<{ address: string; groupId: string | null } | null> {
  if (args.contact_type === "phone") {
    const phone = String(args.contact_id ?? "").trim();
    return phone ? { address: phone, groupId: null } : null;
  }
  if (args.contact_type !== "group") {
    return null;
  }
  const group = await groupTargetFor(supabase, args.contact_id, tenantId);

  return group ? { address: group.groupChatId, groupId: group.groupId } : null;
}
