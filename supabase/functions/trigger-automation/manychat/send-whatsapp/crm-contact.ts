import {
  type ManyChatSendContext,
  shouldLinkSubscriberToCrm,
} from "./context.ts";
import { isValidSubscriberId } from "../integration.ts";
import { verifyAndFixSubscriberId } from "./verify-subscriber.ts";

/**
 * Loads the client (preferred: lead-alert webhooks may send both ids) or the
 * lead into the context and returns its verified subscriber id, if any.
 */
export async function loadCrmContact(
  ctx: ManyChatSendContext,
  data: any,
): Promise<string | null> {
  if (data.client_id) {
    const { data: client } = await ctx.supabase
      .from("clients")
      .select("id, manychat_subscriber_id, contact_name, phone")
      .eq("id", data.client_id)
      .single();
    ctx.contactRecord = client;
    ctx.contactType = "client";
    if (!ctx.contactPhone && !ctx.phoneField) {
      ctx.contactPhone = client?.phone ?? null;
    }
    if (ctx.contactPhone && shouldLinkSubscriberToCrm(ctx)) {
      const savedId = isValidSubscriberId(client?.manychat_subscriber_id)
        ? client.manychat_subscriber_id
        : null;
      return verifyAndFixSubscriberId(
        ctx,
        ctx.contactPhone,
        savedId,
        "client",
        client.id,
      );
    }
  } else if (data.lead_id) {
    const { data: lead } = await ctx.supabase
      .from("leads")
      .select("id, manychat_subscriber_id, contact_name, phone")
      .eq("id", data.lead_id)
      .eq("tenant_id", ctx.tenantId)
      .single();
    ctx.contactRecord = lead;
    ctx.contactType = "lead";
    if (!ctx.contactPhone && !ctx.phoneField) {
      ctx.contactPhone = lead?.phone ?? null;
    }
    if (lead && ctx.contactPhone && shouldLinkSubscriberToCrm(ctx)) {
      const savedId = isValidSubscriberId(lead?.manychat_subscriber_id)
        ? lead.manychat_subscriber_id
        : null;
      return verifyAndFixSubscriberId(
        ctx,
        ctx.contactPhone,
        savedId,
        "lead",
        lead.id,
      );
    }
  }
  return null;
}
