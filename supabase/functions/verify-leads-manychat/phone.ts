/** The phone forms the lead check looks a lead up by, and its JSON reader. */

// Normalize phone for comparison
function normalizePhone(phone: string): string {
  if (!phone) {
    return "";
  }
  let cleaned = phone.replace(/\D/g, "");
  if (cleaned.startsWith("972")) {
    cleaned = cleaned.slice(3);
  }
  if (cleaned.startsWith("0")) {
    cleaned = cleaned.slice(1);
  }
  return cleaned;
}

// Generate phone variations for lookup
export function getPhoneCandidates(phone: string): Array<string> {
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
