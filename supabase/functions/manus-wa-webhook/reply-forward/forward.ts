/**
 * A reply to a WhatsApp message an assistant sent for a person goes straight to that person:
 * Zumi wrote to someone for Dani from the org's line, they answer there, and Dani gets the answer
 * on their own WhatsApp without asking. The same for every member and org, and for Carmen and Lilo.
 */
import { approvedCode } from "../../_shared/carmen/approvals/spoken-code.ts";
import { ownRoutes } from "../../_shared/claude-byo/own-routes.ts";
import { phoneListed } from "../../_shared/project-routes/phones.ts";
import { memberOwnPhone } from "../../_shared/staff-alert/member-phone.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import {
  postManusWaSend,
  senderAccepted,
} from "../../_shared/whatsapp/manus-send.ts";
import { mediaMessageText } from "../inline-media.ts";
import { findAnsweredSend, type Reply } from "./find-send.ts";
import { forwardText } from "./text.ts";

/** A private message that reached an org's line, already stored. */
export type PrivateReply = Reply & {
  /** The gateway's payload, which names the picture or file that came with the text. */
  payload: unknown;
  messageText: string;
  /** The name on the sender's WhatsApp. */
  senderName: string | null;
  clientId: string | null;
  leadId: string | null;
};

/**
 * Forwards the reply after the webhook answers: the line spaces its sends, so this one may wait.
 * Never rejects; a failure is logged and the message stays in the chat as before.
 */
export function forwardReplyInBackground(
  db: DbClient,
  reply: PrivateReply,
): void {
  const work = forwardReply(db, reply).catch((cause) =>
    console.error("[reply-forward] reply not forwarded:", cause),
  );
  if (typeof EdgeRuntime !== "undefined") {
    EdgeRuntime.waitUntil(work);
  }
}

/** Sends the reply to the person whose message it answers; false when it answers none. */
export async function forwardReply(
  db: DbClient,
  reply: PrivateReply,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  // "כן 4821" answers Carmen's approval queue, not a person.
  const text = mediaMessageText(reply.payload, reply.messageText);
  if (!text || approvedCode(text) !== null) {
    return false;
  }
  const send = await findAnsweredSend(db, reply);
  if (!send) {
    return false;
  }
  const phone = await memberOwnPhone(db, reply.tenantId, send.userId);
  if (!phone) {
    console.warn("[reply-forward] no phone for the person it was sent for", {
      tenantId: reply.tenantId,
      userId: send.userId,
    });
    return false;
  }
  if (phoneListed(reply.phone, [phone])) {
    return false;
  }

  const name = send.recipientName ?? (await contactName(db, reply));
  const outcome = await postManusWaSend(
    "staff_alert",
    {
      integrationId: await chatLine(db, reply, send.userId),
      tenantId: reply.tenantId,
      phoneNumber: phone,
      senderUserId: send.userId,
      message: forwardText({
        name,
        phone: reply.phone,
        text,
        answered: send.message,
      }),
    },
    fetchImpl,
  );
  if (!senderAccepted(outcome)) {
    throw new Error(`send ${outcome.httpStatus ?? "-"} ${outcome.error ?? ""}`);
  }
  return true;
}

/** The line the person talks to their own Claude on, so they can answer there; else this one. */
async function chatLine(
  db: DbClient,
  reply: PrivateReply,
  userId: string,
): Promise<string> {
  const routes = await ownRoutes(db, reply.tenantId, userId);
  const lines = routes.flatMap((route) => route.link.integration_id ?? []);
  return lines.includes(reply.integrationId)
    ? reply.integrationId
    : (lines[0] ?? reply.integrationId);
}

/** The replier's name on their client or lead card, else on WhatsApp. */
async function contactName(
  db: DbClient,
  reply: PrivateReply,
): Promise<string | null> {
  if (reply.clientId) {
    const { data, error } = await db
      .from("clients")
      .select("name")
      .eq("tenant_id", reply.tenantId)
      .eq("id", reply.clientId)
      .maybeSingle();
    if (error) {
      throw new Error(`client name: ${error.message}`);
    }
    return data?.name ?? reply.senderName;
  }
  if (reply.leadId) {
    const { data, error } = await db
      .from("leads")
      .select("contact_name, company_name")
      .eq("tenant_id", reply.tenantId)
      .eq("id", reply.leadId)
      .maybeSingle();
    if (error) {
      throw new Error(`lead name: ${error.message}`);
    }
    return data?.contact_name || data?.company_name || reply.senderName;
  }
  return reply.senderName;
}
