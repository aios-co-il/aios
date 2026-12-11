import { readManyChatSubscriberFields } from "../custom-fields.ts";
import { leadAlertFieldMismatches } from "../lead-alert-fields.ts";
import {
  removeManyChatTag,
  retriggerManyChatTag,
  waitForManyChatTagRemoved,
} from "../tags.ts";
import { MANYCHAT_BASE_URL } from "../integration.ts";

export interface ManyChatDelivery {
  apiKey: string;
  subscriberIdNum: number;
  flowNs: string;
  /** Parsed `manychat_tag_id`; NaN when the step has none. */
  tagIdNum: number;
  fieldsUpdated: boolean;
  resolvedFields: Record<string, string>;
}

async function clearTagBeforeFlow(d: ManyChatDelivery): Promise<void> {
  await removeManyChatTag(
    MANYCHAT_BASE_URL,
    d.apiKey,
    d.subscriberIdNum,
    d.tagIdNum,
  );
  const tagWait = await waitForManyChatTagRemoved(
    MANYCHAT_BASE_URL,
    d.apiKey,
    d.subscriberIdNum,
    d.tagIdNum,
  );
  if (!tagWait.removed) {
    console.warn(
      `[send_whatsapp] tag ${d.tagIdNum} still on subscriber ${d.subscriberIdNum} before sendFlow; continuing`,
    );
  }
}

async function checkFieldsStillSet(d: ManyChatDelivery): Promise<void> {
  const fieldsBeforeSend = await readManyChatSubscriberFields(
    MANYCHAT_BASE_URL,
    d.apiKey,
    d.subscriberIdNum,
  );
  const preSendMismatches = leadAlertFieldMismatches(
    fieldsBeforeSend,
    d.resolvedFields,
  );
  if (preSendMismatches.length) {
    throw new Error(
      `שדות ManyChat השתנו לפני sendFlow (${preSendMismatches.slice(0, 2).join("; ")})`,
    );
  }
}

/**
 * Starts the flow with sendFlow. Used only with `manychat_delivery: "sendFlow"`:
 * sendFlow reports success but often does not deliver a tag-triggered flow.
 */
export async function deliverBySendFlow(d: ManyChatDelivery): Promise<any> {
  const hasTag = Number.isFinite(d.tagIdNum);
  if (hasTag) {
    await clearTagBeforeFlow(d);
  }
  if (d.fieldsUpdated) {
    await checkFieldsStillSet(d);
  }
  await new Promise((resolve) => setTimeout(resolve, 3000));
  const flowResponse = await fetch(`${MANYCHAT_BASE_URL}/sending/sendFlow`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${d.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      subscriber_id: d.subscriberIdNum,
      flow_ns: d.flowNs,
    }),
  });
  const flowResult = await flowResponse.json().catch(() => ({}));
  if (!flowResponse.ok || flowResult?.status !== "success") {
    throw new Error(
      `שגיאה בשליחת Flow ב-ManyChat: ${JSON.stringify(flowResult)}`,
    );
  }
  if (hasTag) {
    await removeManyChatTag(
      MANYCHAT_BASE_URL,
      d.apiKey,
      d.subscriberIdNum,
      d.tagIdNum,
    );
  }
  return flowResult;
}

/** Re-adds the tag, which starts the ManyChat flow «ליד חדש ללקוח». */
export function deliverByTag(d: ManyChatDelivery) {
  return retriggerManyChatTag(
    MANYCHAT_BASE_URL,
    d.apiKey,
    d.subscriberIdNum,
    d.tagIdNum,
  );
}
