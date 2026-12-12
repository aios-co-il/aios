/**
 * The ManyChat subscriber for a lead: found by phone, then email; else
 * created with phone and WhatsApp phone; on "already exists" looked up again.
 * A lead with none is marked SYNC_CONFLICT so it is not tried again.
 */
import type { SyncClient } from "./caller.ts";
import type { SyncLead } from "./lead-counts.ts";
import {
  findSubscriberIdByEmail,
  findSubscriberIdByPhone,
  formatPhoneForManyChat,
  getPhoneLookupCandidates,
  safeJson,
} from "./manychat-lookup.ts";

export type SubscriberOutcome = {
  subscriberId: string | null;
  wasExisting: boolean;
  wasSkipped: boolean;
  errorMessage: string | null;
};

/** Looks up by the lead's phone candidates, then by its email. */
async function lookUp(apiKey: string, lead: SyncLead, phones: Array<string>) {
  let subscriberId = await findSubscriberIdByPhone(apiKey, phones);
  if (!subscriberId) {
    subscriberId = await findSubscriberIdByEmail(apiKey, lead.email);
  }
  return subscriberId;
}

/** Creates the subscriber in ManyChat and returns its answer. */
async function createSubscriber(apiKey: string, lead: SyncLead) {
  const formattedPhone = formatPhoneForManyChat(lead.phone);
  const nameParts = (lead.contact_name || "").split(" ");
  const firstName = nameParts[0] || lead.company_name || "Lead";
  const lastName = nameParts.slice(1).join(" ") || "";
  const createRes = await fetch(
    "https://api.manychat.com/fb/subscriber/createSubscriber",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        first_name: firstName,
        last_name: lastName,
        // Both phone and whatsapp_phone, for reliable later lookups.
        phone: `+${formattedPhone}`,
        whatsapp_phone: `+${formattedPhone}`,
        email: lead.email || undefined,
        has_opt_in_sms: true,
        has_opt_in_email: !!lead.email,
        consent_phrase: "אני מאשר קבלת הודעות ודיוור פרסומי",
      }),
    },
  );
  return await safeJson(createRes);
}

/** Finds or creates the lead's subscriber, marking a conflict when neither works. */
export async function resolveSubscriber(
  supabase: SyncClient,
  apiKey: string,
  lead: SyncLead,
): Promise<SubscriberOutcome> {
  const phones = getPhoneLookupCandidates(lead.phone);
  const out: SubscriberOutcome = {
    subscriberId: await lookUp(apiKey, lead, phones),
    wasExisting: false,
    wasSkipped: false,
    errorMessage: null,
  };
  if (out.subscriberId) {
    out.wasExisting = true;
    return out;
  }
  const createData = await createSubscriber(apiKey, lead);
  if (createData.status === "success" && createData.data?.id) {
    out.subscriberId = createData.data.id;
  } else if (
    JSON.stringify(createData).toLowerCase().includes("already exists")
  ) {
    out.subscriberId = await lookUp(apiKey, lead, phones);
    out.wasExisting = !!out.subscriberId;
  }
  if (!out.subscriberId) {
    out.wasSkipped = true;
    out.errorMessage = `Could not find or create subscriber: ${JSON.stringify(createData)}`;
    await supabase
      .from("leads")
      .update({ manychat_subscriber_id: "SYNC_CONFLICT" })
      .eq("id", lead.id);
  }
  return out;
}
