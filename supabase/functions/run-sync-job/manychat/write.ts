// Writing to ManyChat: create a subscriber, set the phone custom field, add
// the job's tag. Literal URLs, so the client-send call-site scan sees the tag call.
import { manychatHeaders, safeJson } from "../../_shared/manychat/http.ts";

/** The fields of a lead a new subscriber is created from. */
export type SubscriberLead = {
  contact_name: string | null;
  company_name: string | null;
  email: string | null;
};

/** Creates a WhatsApp/SMS-opted-in subscriber; returns ManyChat's parsed answer. */
export async function createSubscriber(
  apiKey: string,
  lead: SubscriberLead,
  formattedPhone: string,
): Promise<any> {
  const nameParts = (lead.contact_name || "").split(" ");
  const firstName = nameParts[0] || lead.company_name || "Lead";
  const lastName = nameParts.slice(1).join(" ") || "";

  const createRes = await fetch(
    "https://api.manychat.com/fb/subscriber/createSubscriber",
    {
      method: "POST",
      headers: manychatHeaders(apiKey),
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

/** Sets a custom field; true when ManyChat answers success. */
export async function setCustomField(
  apiKey: string,
  subscriberId: string,
  fieldId: number,
  value: string,
): Promise<boolean> {
  const res = await fetch(
    "https://api.manychat.com/fb/subscriber/setCustomField",
    {
      method: "POST",
      headers: manychatHeaders(apiKey),
      body: JSON.stringify({
        subscriber_id: subscriberId,
        field_id: fieldId,
        field_value: value,
      }),
    },
  );
  const data = await safeJson(res);
  return data?.status === "success";
}

/** Adds the tag; the answer is not read. */
export async function addTag(
  apiKey: string,
  subscriberId: string,
  tagId: number,
): Promise<void> {
  await fetch("https://api.manychat.com/fb/subscriber/addTag", {
    method: "POST",
    headers: manychatHeaders(apiKey),
    body: JSON.stringify({
      subscriber_id: subscriberId,
      tag_id: tagId,
    }),
  });
}
