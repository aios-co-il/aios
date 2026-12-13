/**
 * The ManyChat subscriber for a lead: found by phone, then email, then the
 * phone_number custom field; else created; on "already exists" looked up
 * again. A lead with none is marked SYNC_CONFLICT so it is not tried again.
 */
import type { SyncClient } from "./caller.ts";
import type { SyncLead } from "./lead-counts.ts";
import {
  findSubscriberByCustomField,
  findSubscriberByEmail,
  findSubscriberByPhone,
  safeJson,
} from "./manychat-api.ts";
import { formatPhoneForManyChat, getPhoneLookupCandidates } from "./phone.ts";

export type SubscriberOutcome = {
  subscriberId: string | null;
  wasSkipped: boolean;
  errorMessage: string | null;
};

/** Looks up by phone, email, then the phone_number field when there is one; one at a time, for rate limits. */
async function lookUp(
  apiKey: string,
  lead: SyncLead,
  phones: Array<string>,
  phoneFieldId: number | null,
): Promise<string | null> {
  let subscriberId = await findSubscriberByPhone(apiKey, phones);
  if (!subscriberId) {
    subscriberId = await findSubscriberByEmail(apiKey, lead.email);
  }
  if (!subscriberId && phoneFieldId) {
    subscriberId = await findSubscriberByCustomField(
      apiKey,
      phoneFieldId,
      phones,
    );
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
      },
      body: JSON.stringify({
        first_name: firstName,
        last_name: lastName,
        phone: `+${formattedPhone}`,
        whatsapp_phone: `+${formattedPhone}`,
        email: lead.email || undefined,
        has_opt_in_sms: true,
        has_opt_in_email: !!lead.email,
        consent_phrase: "אני מאשר קבלת הודעות",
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
  phoneFieldId: number | null,
): Promise<SubscriberOutcome> {
  const phones = getPhoneLookupCandidates(lead.phone);
  const out: SubscriberOutcome = {
    subscriberId: await lookUp(apiKey, lead, phones, phoneFieldId),
    wasSkipped: false,
    errorMessage: null,
  };
  if (out.subscriberId) {
    return out;
  }
  const createData = await createSubscriber(apiKey, lead);
  if (createData.status === "success" && createData.data?.id) {
    out.subscriberId = createData.data.id;
  } else if (
    JSON.stringify(createData).toLowerCase().includes("already exists")
  ) {
    out.subscriberId = await lookUp(apiKey, lead, phones, phoneFieldId);
  }
  if (!out.subscriberId) {
    out.wasSkipped = true;
    out.errorMessage = `Could not create/find subscriber: ${JSON.stringify(createData)}`;
    await supabase
      .from("leads")
      .update({ manychat_subscriber_id: "SYNC_CONFLICT" })
      .eq("id", lead.id);
  }
  return out;
}
