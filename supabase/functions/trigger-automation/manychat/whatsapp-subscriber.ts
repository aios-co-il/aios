import {
  findSubscriberByCustomFieldMC,
  manyChatPhoneCandidates,
  manyChatPhoneLast9,
  pickManyChatSubscriberByWhatsAppPhone,
} from "./subscriber-lookup.ts";

export async function findSubscriberByWhatsAppPhoneMC(
  apiKey: string,
  fieldId: number | null,
  targetPhone: string,
): Promise<string | null> {
  const targetLast9 = manyChatPhoneLast9(targetPhone);
  if (!targetLast9) {
    return null;
  }
  const candidates = manyChatPhoneCandidates(targetPhone);

  if (fieldId) {
    const foundByField = await findSubscriberByCustomFieldMC(
      apiKey,
      fieldId,
      candidates,
    );
    if (foundByField) {
      return foundByField;
    }

    // ManyChat WA contacts often keep phone_number as literal "{{phone}}" with no system phone.
    for (const placeholder of ["{{phone}}", "{{client_phone}}"]) {
      try {
        const url = `https://api.manychat.com/fb/subscriber/findByCustomField?field_id=${fieldId}&field_value=${encodeURIComponent(placeholder)}`;
        const res = await fetch(url, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
        });
        if (!res.ok) {
          continue;
        }
        const data = await res.json();
        if (data?.status !== "success" || !data?.data) {
          continue;
        }
        const match = pickManyChatSubscriberByWhatsAppPhone(
          data.data,
          targetLast9,
        );
        if (match) {
          console.warn(
            `[send_whatsapp] recovered subscriber ${match} via phone_number="${placeholder}"`,
          );
          return match;
        }
      } catch {
        // try next placeholder
      }
    }
  }

  for (const phoneFormat of candidates) {
    try {
      const searchUrl = `https://api.manychat.com/fb/subscriber/findBySystemField?phone=${encodeURIComponent(phoneFormat)}`;
      const res = await fetch(searchUrl, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
      });
      if (!res.ok) {
        continue;
      }
      const data = await res.json();
      const match = pickManyChatSubscriberByWhatsAppPhone(
        data?.data,
        targetLast9,
      );
      if (match) {
        return match;
      }
    } catch {
      // try next format
    }
  }

  return null;
}
