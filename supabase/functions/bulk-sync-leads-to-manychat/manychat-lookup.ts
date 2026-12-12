/** Phone formats and ManyChat subscriber lookups for the bulk lead sync. */

export function normalizePhone(phone: string): string {
  if (!phone) {
    return "";
  }
  // Remove all non-digit characters
  let cleaned = phone.replace(/\D/g, "");

  // Handle Israeli numbers
  if (cleaned.startsWith("972")) {
    cleaned = cleaned.slice(3);
  }
  if (cleaned.startsWith("0")) {
    cleaned = cleaned.slice(1);
  }

  return cleaned;
}

export function formatPhoneForManyChat(phone: string): string {
  const cleaned = normalizePhone(phone);
  // Default canonical form for lookups
  return `972${cleaned}`;
}

export function getPhoneLookupCandidates(phone: string): Array<string> {
  const cleaned = normalizePhone(phone);
  if (!cleaned) {
    return [];
  }

  const withCountry = `972${cleaned}`;
  return [`+${withCountry}`, withCountry, `0${cleaned}`, cleaned].filter(
    Boolean,
  );
}

export async function safeJson(res: Response): Promise<any> {
  const contentType = res.headers.get("content-type") || "";
  const text = await res.text();
  if (!contentType.includes("application/json")) {
    return { __nonJson: true, status: res.status, text: text.slice(0, 500) };
  }
  try {
    return JSON.parse(text);
  } catch (_e) {
    return { __parseError: true, status: res.status, text: text.slice(0, 500) };
  }
}

export async function findSubscriberIdByPhone(
  apiKey: string,
  phoneCandidates: Array<string>,
): Promise<string | null> {
  for (const candidate of phoneCandidates) {
    const url = `https://api.manychat.com/fb/subscriber/findBySystemField?phone=${encodeURIComponent(candidate)}`;
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
    });

    const data = await safeJson(res);

    // Expected: { status: 'success', data: { id: ... } }
    if (data?.status === "success" && data?.data?.id) {
      return String(data.data.id);
    }
  }
  return null;
}

export async function findSubscriberIdByEmail(
  apiKey: string,
  email?: string | null,
): Promise<string | null> {
  if (!email) {
    return null;
  }
  const url = `https://api.manychat.com/fb/subscriber/findBySystemField?email=${encodeURIComponent(email)}`;
  const res = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
  });

  const data = await safeJson(res);

  if (data?.status === "success" && data?.data?.id) {
    return String(data.data.id);
  }
  return null;
}
