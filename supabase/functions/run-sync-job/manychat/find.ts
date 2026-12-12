// Finding an existing ManyChat subscriber by phone, email or the phone
// custom field. A 429 skips to the next candidate after a pause.
import {
  manychatHeaders,
  rateLimitPause,
  safeJson,
} from "../../_shared/manychat/http.ts";

const API = "https://api.manychat.com/fb/subscriber";

/** The first subscriber a lookup URL finds, trying each URL in order. */
async function firstFound(
  apiKey: string,
  urls: Array<string>,
): Promise<string | null> {
  for (const url of urls) {
    const res = await fetch(url, { headers: manychatHeaders(apiKey) });
    if (res.status === 429) {
      await rateLimitPause();
      continue;
    }
    const data = await safeJson(res);
    if (data?.status === "success" && data?.data?.id) {
      return String(data.data.id);
    }
  }
  return null;
}

/** The subscriber with one of these phones. */
export async function findSubscriberByPhone(
  apiKey: string,
  candidates: Array<string>,
): Promise<string | null> {
  return await firstFound(
    apiKey,
    candidates.map(
      (candidate) =>
        `${API}/findBySystemField?phone=${encodeURIComponent(candidate)}`,
    ),
  );
}

/** The subscriber with this email; no email, no lookup. */
export async function findSubscriberByEmail(
  apiKey: string,
  email?: string | null,
): Promise<string | null> {
  if (!email) {
    return null;
  }
  return await firstFound(apiKey, [
    `${API}/findBySystemField?email=${encodeURIComponent(email)}`,
  ]);
}

/** The subscriber whose phone custom field holds one of these phones. */
export async function findSubscriberByCustomField(
  apiKey: string,
  fieldId: number,
  candidates: Array<string>,
): Promise<string | null> {
  return await firstFound(
    apiKey,
    candidates.map(
      (candidate) =>
        `${API}/findByCustomField?field_id=${fieldId}&field_value=${encodeURIComponent(candidate)}`,
    ),
  );
}

/** The subscriber by phone, then email, then the phone custom field. */
export async function findSubscriber(
  apiKey: string,
  lead: { email?: string | null },
  phoneCandidates: Array<string>,
  phoneFieldId: number | null,
): Promise<string | null> {
  let subscriberId = await findSubscriberByPhone(apiKey, phoneCandidates);
  if (!subscriberId) {
    subscriberId = await findSubscriberByEmail(apiKey, lead.email);
  }
  if (!subscriberId && phoneFieldId) {
    subscriberId = await findSubscriberByCustomField(
      apiKey,
      phoneFieldId,
      phoneCandidates,
    );
  }
  return subscriberId;
}
