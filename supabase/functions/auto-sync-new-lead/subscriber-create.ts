import { safeJson } from "../_shared/manychat/http.ts";
import { formatPhoneForManyChat } from "../_shared/manychat/phone.ts";
import { setPhoneCustomField } from "./subscriber-update.ts";

// Create new subscriber in ManyChat
export async function createManyChatSubscriber(
  apiKey: string,
  lead: {
    contact_name?: string | null;
    company_name: string;
    phone: string;
    email?: string | null;
  },
): Promise<{ id: string } | null> {
  const formattedPhone = formatPhoneForManyChat(lead.phone);
  const nameParts = (lead.contact_name || "").split(" ");
  const firstName = nameParts[0] || lead.company_name || "Lead";
  const lastName = nameParts.slice(1).join(" ") || "";

  // Some ManyChat accounts deny importing phone to system fields.
  // We first try with phone+whatsapp_phone, then retry without phone if needed.
  const payloadWithPhone: any = {
    first_name: firstName,
    last_name: lastName,
    phone: `+${formattedPhone}`,
    whatsapp_phone: `+${formattedPhone}`,
    has_opt_in_sms: true,
    // Some ManyChat accounts deny importing email. Don't attempt it on create.
    has_opt_in_email: false,
    consent_phrase: "אני מאשר קבלת הודעות ודיוור פרסומי",
  };

  let createRes = await fetch(
    "https://api.manychat.com/fb/subscriber/createSubscriber",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payloadWithPhone),
    },
  );

  let createData = await safeJson(createRes);

  // Check if first attempt SUCCEEDED (status=success with id) vs FAILED with permission error
  const createStr = JSON.stringify(createData);
  const isSuccess = createData?.status === "success" && createData?.data?.id;

  // Only retry WITHOUT phone if first attempt actually FAILED (not just warning on success)
  if (!isSuccess && createStr.includes("Permission denied to import phone")) {
    const payloadNoPhone: any = {
      first_name: firstName,
      last_name: lastName,
      whatsapp_phone: `+${formattedPhone}`,
      has_opt_in_sms: true,
      // Some ManyChat accounts deny importing email. Don't attempt it on create.
      has_opt_in_email: false,
      consent_phrase: "אני מאשר קבלת הודעות ודיוור פרסומי",
    };
    createRes = await fetch(
      "https://api.manychat.com/fb/subscriber/createSubscriber",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payloadNoPhone),
      },
    );
    createData = await safeJson(createRes);
  }

  if (createData.status === "success" && createData.data?.id) {
    const subscriberId = String(createData.data.id);

    // IMPORTANT: Save phone to custom field for future lookups
    await setPhoneCustomField(apiKey, subscriberId, `+${formattedPhone}`);

    return { id: subscriberId };
  }

  return null;
}
