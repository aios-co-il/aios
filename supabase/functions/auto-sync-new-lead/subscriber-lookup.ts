import { safeJson } from "../_shared/manychat/http.ts";

// Find subscriber by phone in ManyChat (SEQUENTIAL to avoid rate limits)
export async function findSubscriberByPhone(
  apiKey: string,
  phoneCandidates: Array<string>,
): Promise<string | null> {
  for (const candidate of phoneCandidates) {
    try {
      const url = `https://api.manychat.com/fb/subscriber/findBySystemField?phone=${encodeURIComponent(candidate)}`;
      const res = await fetch(url, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
      });

      const data = await safeJson(res);

      if (data?.status === "success" && data?.data?.id) {
        return String(data.data.id);
      }

      // If rate limited, wait and continue
      if (res.status === 429 || data?.message?.includes("max rps")) {
        await new Promise((r) => setTimeout(r, 2000));
      }
    } catch (e) {
      console.error(`Error searching by phone ${candidate}:`, e);
    }
  }
  return null;
}

// Find subscriber by email in ManyChat
export async function findSubscriberByEmail(
  apiKey: string,
  email?: string | null,
): Promise<string | null> {
  if (!email) {
    return null;
  }

  try {
    const url = `https://api.manychat.com/fb/subscriber/findBySystemField?email=${encodeURIComponent(email)}`;
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
    });

    const data = await safeJson(res);

    if (data?.status === "success" && data?.data?.id) {
      return String(data.data.id);
    }
  } catch (e) {
    console.error(`Error searching by email:`, e);
  }
  return null;
}

// Find subscriber by Custom Field using field_id (NOT field_name!)
// This is the CORRECT way according to ManyChat API docs
export async function findSubscriberByCustomField(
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

      const data = await safeJson(res);

      if (data?.status === "success" && data?.data?.id) {
        return String(data.data.id);
      }

      // If rate limited, wait and continue
      if (res.status === 429 || data?.message?.includes("max rps")) {
        await new Promise((r) => setTimeout(r, 2000));
      }
    } catch (e) {
      console.error(`Error finding by custom field ${candidate}:`, e);
    }
  }
  return null;
}
