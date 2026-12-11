// The change's messages are stored on the line's tenant, matched to a client
// or lead by phone. A live inbound message then warms a lead number and goes
// to Carmen.
import { collectWebhookMessages } from "../../_shared/meta-whatsapp.ts";
import { runCarmenTurn } from "../carmen/carmen-turn.ts";
import type { LineChange } from "../request/line-change.ts";
import { storeMessage } from "./store-message.ts";
import { warmLeadNumber } from "./lead-warming.ts";
import { isLiveInbound, type ContactNames } from "./webhook-message.ts";

/** Stores every message in the change; returns how many were stored. */
export async function storeMessages(change: LineChange): Promise<number> {
  const contactNames: ContactNames = new Map();
  for (const contact of change.value.contacts ?? []) {
    if (contact.wa_id) {
      contactNames.set(
        String(contact.wa_id),
        String(contact.profile?.name ?? ""),
      );
    }
  }

  let processed = 0;
  for (const item of collectWebhookMessages(change.value, change.field)) {
    const stored = await storeMessage(change, item, contactNames);
    if (!stored) {
      continue;
    }
    processed++;

    if (!isLiveInbound(item)) {
      continue;
    }
    // Lead-number warming runs before Carmen, and can keep her quiet.
    if (await warmLeadNumber(change, item, contactNames)) {
      continue;
    }
    await runCarmenTurn(change, item, stored, contactNames);
  }
  return processed;
}
