// Custom field name for phone number in ManyChat (must be created manually in ManyChat)
export const PHONE_CUSTOM_FIELD_NAME = "phone_number";

// Safe JSON parsing helper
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
