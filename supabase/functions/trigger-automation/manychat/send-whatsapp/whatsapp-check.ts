import { MANYCHAT_BASE_URL } from "../integration.ts";

/** True when the subscriber is live and has a WhatsApp phone (not Messenger). */
export async function subscriberHasWhatsApp(
  apiKey: string,
  subId: string,
): Promise<boolean> {
  try {
    const infoUrl = `${MANYCHAT_BASE_URL}/subscriber/getInfo?subscriber_id=${encodeURIComponent(subId)}`;
    const res = await fetch(infoUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
    });
    if (!res.ok) {
      return false;
    }
    const info = await res.json();
    const sub = info?.data;
    if (sub?.status === "deleted") {
      return false;
    }
    if (!sub?.whatsapp_phone) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
