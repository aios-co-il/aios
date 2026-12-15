import { MANYCHAT_BASE_URL } from "../integration.ts";

function postCreateSubscriber(apiKey: string, body: any) {
  return fetch(`${MANYCHAT_BASE_URL}/subscriber/createSubscriber`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

function deniesPhoneImport(createResult: any): boolean {
  const createResultStr = JSON.stringify(createResult);
  return (
    (createResultStr.includes("Permission denied to import phone") ||
      createResultStr.includes("Permission denied")) &&
    (createResultStr.includes("phone") || createResultStr.includes("warning"))
  );
}

/**
 * Creates the subscriber with `phone`, and again without it when the account
 * may not import phones. Returns ManyChat's last answer.
 */
export async function createLeadSubscriber(
  apiKey: string,
  contactName: string,
  whatsappPhone: string,
): Promise<any> {
  const createBodyBase: any = {
    first_name: contactName,
    whatsapp_phone: whatsappPhone,
    has_opt_in_sms: true,
    // Some ManyChat accounts deny importing email. We don't import it on create.
    has_opt_in_email: false,
    consent_phrase: "אני מאשר קבלת הודעות ודיוור פרסומי",
  };
  let createResponse = await postCreateSubscriber(apiKey, {
    ...createBodyBase,
    phone: whatsappPhone,
  });
  let createResult = await createResponse.json();
  if (deniesPhoneImport(createResult)) {
    createResponse = await postCreateSubscriber(apiKey, { ...createBodyBase });
    createResult = await createResponse.json();
  }
  return createResult;
}
