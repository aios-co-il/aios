import { MANYCHAT_BASE_URL } from "../integration.ts";

/** True when the step names a tag (`"none"` means no tag). */
export function hasLeadTag(tagId: any): boolean {
  return Boolean(tagId && tagId !== "none");
}

function postAddTag(apiKey: string, subscriberId: string, tagId: any) {
  return fetch(`${MANYCHAT_BASE_URL}/subscriber/addTag`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      subscriber_id: subscriberId,
      tag_id: parseInt(tagId),
    }),
  });
}

/** Adds the tag and returns ManyChat's answer (a bad JSON body throws). */
export async function addLeadTag(
  apiKey: string,
  subscriberId: string,
  tagId: any,
): Promise<any> {
  const tagResponse = await postAddTag(apiKey, subscriberId, tagId);
  return tagResponse.json();
}

/** Adds the tag without reading the answer. */
export async function addLeadTagUnread(
  apiKey: string,
  subscriberId: string,
  tagId: any,
): Promise<void> {
  await postAddTag(apiKey, subscriberId, tagId);
}
