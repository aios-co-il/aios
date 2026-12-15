export async function removeManyChatTag(
  baseUrl: string,
  apiKey: string,
  subscriberId: number,
  tagId: number,
): Promise<void> {
  try {
    await fetch(`${baseUrl}/subscriber/removeTag`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        subscriber_id: subscriberId,
        tag_id: tagId,
      }),
    });
  } catch (removeErr) {
    console.warn("[send_whatsapp] removeTag failed (continuing):", removeErr);
  }
}

const manyChatSleep = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function readManyChatSubscriberTagIds(
  baseUrl: string,
  apiKey: string,
  subscriberId: number,
): Promise<Array<number>> {
  try {
    const infoRes = await fetch(
      `${baseUrl}/subscriber/getInfo?subscriber_id=${encodeURIComponent(String(subscriberId))}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
      },
    );
    if (!infoRes.ok) {
      return [];
    }
    const info = await infoRes.json();
    const tags = info?.data?.tags;
    if (!Array.isArray(tags)) {
      return [];
    }
    return tags
      .map((tag: { id?: unknown }) => Number(tag?.id))
      .filter((id: number) => Number.isFinite(id));
  } catch {
    return [];
  }
}

export async function waitForManyChatTagRemoved(
  baseUrl: string,
  apiKey: string,
  subscriberId: number,
  tagId: number,
  opts?: { maxAttempts?: number; intervalMs?: number },
): Promise<{ removed: boolean; attempts: number }> {
  const maxAttempts = opts?.maxAttempts ?? 12;
  const intervalMs = opts?.intervalMs ?? 750;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const tagIds = await readManyChatSubscriberTagIds(
      baseUrl,
      apiKey,
      subscriberId,
    );
    if (!tagIds.includes(tagId)) {
      return { removed: true, attempts: attempt + 1 };
    }
    if (attempt === 0 || attempt % 3 === 0) {
      await removeManyChatTag(baseUrl, apiKey, subscriberId, tagId);
    }
    await manyChatSleep(intervalMs);
  }

  return { removed: false, attempts: maxAttempts };
}

export async function retriggerManyChatTag(
  baseUrl: string,
  apiKey: string,
  subscriberId: number,
  tagId: number,
): Promise<{
  tag_result: unknown;
  tag_wait: { removed: boolean; attempts: number };
}> {
  await removeManyChatTag(baseUrl, apiKey, subscriberId, tagId);
  const tagWait = await waitForManyChatTagRemoved(
    baseUrl,
    apiKey,
    subscriberId,
    tagId,
  );
  if (!tagWait.removed) {
    console.warn(
      `[send_whatsapp] tag ${tagId} still on subscriber ${subscriberId} after wait; addTag anyway`,
    );
  }

  const tagResponse = await fetch(`${baseUrl}/subscriber/addTag`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      subscriber_id: subscriberId,
      tag_id: tagId,
    }),
  });
  const tagResult = await tagResponse.json().catch(() => ({}));
  if (!tagResponse.ok || tagResult?.status !== "success") {
    throw new Error(
      `שגיאה בהוספת טאג ב-ManyChat: ${JSON.stringify(tagResult)}`,
    );
  }

  return { tag_result: tagResult, tag_wait: tagWait };
}
