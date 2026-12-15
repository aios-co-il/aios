// ManyChat sometimes returns a single object and sometimes an array.
// Prefer subscribers with whatsapp_phone (not deleted).
export function extractSubscriberId(result: any): string | null {
  if (!result || result.status !== "success" || !result.data) {
    return null;
  }
  const subscribers = Array.isArray(result.data) ? result.data : [result.data];

  const withWA = subscribers.find(
    (s: any) => s?.status !== "deleted" && s?.whatsapp_phone && s?.id,
  );
  if (withWA?.id) {
    return String(withWA.id);
  }

  const active = subscribers.find((s: any) => s?.status !== "deleted" && s?.id);
  if (active?.id) {
    return String(active.id);
  }

  const anyWithId = subscribers.find((s: any) => s?.id);
  if (anyWithId?.id) {
    return String(anyWithId.id);
  }

  return null;
}

// Find subscriber by Custom Field using field_id (NOT field_name!)
export async function findSubscriberByCustomFieldMC(
  apiKey: string,
  fieldId: number,
  phoneCandidates: Array<string>,
): Promise<string | null> {
  for (const candidate of phoneCandidates) {
    try {
      // IMPORTANT: Use field_id (numeric) not field_name
      const url = `https://api.manychat.com/fb/subscriber/findByCustomField?field_id=${fieldId}&field_value=${encodeURIComponent(candidate)}`;
      const res = await fetch(url, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
      });

      if (res.ok) {
        const data = await res.json();
        if (data?.status === "success" && data?.data) {
          // Handle both array and object responses from ManyChat API
          const subscribers = Array.isArray(data.data)
            ? data.data
            : [data.data];

          // Prefer ACTIVE subscriber with whatsapp_phone (not deleted)
          const activeWithWA = subscribers.find(
            (s: any) => s?.status !== "deleted" && s?.whatsapp_phone && s?.id,
          );
          if (activeWithWA?.id) {
            return String(activeWithWA.id);
          }

          // Second priority: ACTIVE subscriber (no WA phone but not deleted)
          const activeSubscriber = subscribers.find(
            (s: any) => s?.status !== "deleted" && s?.id,
          );
          if (activeSubscriber?.id) {
            return String(activeSubscriber.id);
          }

          // IMPORTANT: If ONLY deleted subscribers exist, return NULL so we can try to create a new one
          // or search via other methods. Using a deleted subscriber will fail silently.
          const deletedSubscriber = subscribers.find((s: any) => s?.id);
          if (deletedSubscriber?.id) {
            // Return null to trigger fallback logic
            return null;
          }
        }
      }

      // If rate limited, wait
      if (res.status === 429) {
        await new Promise((r) => setTimeout(r, 2000));
      }
    } catch (e) {
      // Try the next phone candidate; return null for fallback lookup if none succeeds.
    }
  }
  return null;
}

export function manyChatPhoneLast9(value: string): string {
  return String(value ?? "")
    .replace(/\D/g, "")
    .slice(-9);
}

export function manyChatPhoneCandidates(phone: string): Array<string> {
  const cleanPhone = phone.replace(/\D/g, "");
  const last9Digits = cleanPhone.slice(-9);
  return [
    ...new Set([
      `+972${last9Digits}`,
      `972${last9Digits}`,
      `0${last9Digits}`,
      cleanPhone,
      last9Digits,
    ]),
  ].filter(Boolean);
}

export function extractManyChatWaIdFromCreateError(
  createResult: unknown,
): string | null {
  const errStr = JSON.stringify(createResult ?? {});
  const match = errStr.match(/WhatsApp ID already exists:\s*(\+?\d+)/i);
  return match?.[1]?.replace(/\D/g, "") || null;
}

export function pickManyChatSubscriberByWhatsAppPhone(
  subscribers: unknown,
  targetLast9: string,
): string | null {
  const rows = Array.isArray(subscribers)
    ? subscribers
    : subscribers
      ? [subscribers]
      : [];
  const withWA = rows.find(
    (subscriber: any) =>
      subscriber?.status !== "deleted" &&
      subscriber?.whatsapp_phone &&
      manyChatPhoneLast9(String(subscriber.whatsapp_phone)) === targetLast9 &&
      subscriber?.id,
  );
  return withWA?.id ? String(withWA.id) : null;
}
