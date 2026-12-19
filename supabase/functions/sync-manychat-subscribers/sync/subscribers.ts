import { getPath } from "../../_shared/provider-json.ts";
import type { Db } from "../db.ts";
import { normalizePhone } from "../phone.ts";
import { json } from "../responses.ts";

/** A ManyChat subscriber found in a message, keyed by its normalized phone. */
export type Subscriber = { phone: string; subscriberId: string | number };
export type SubscribersMap = Map<string, Subscriber>;

/** The subscriber id and phone in one message's ManyChat payload, if both are usable. */
function subscriberOf(providerData: unknown): Subscriber | null {
  const subscriberId =
    getPath(providerData, "subscriber", "id") ||
    getPath(providerData, "subscriber_id") ||
    getPath(providerData, "subscriberId");
  const rawPhone =
    getPath(providerData, "phone") ||
    getPath(providerData, "contact", "phone") ||
    getPath(providerData, "subscriber", "phone");
  let phone = phoneText(rawPhone, "phone");
  // A template placeholder for the phone: use subscriber.id when it looks like a phone.
  if (!phone || phone.startsWith("{{") || phone === "") {
    const possiblePhone = phoneText(
      getPath(providerData, "subscriber", "id"),
      "possiblePhone",
    );
    if (
      possiblePhone &&
      (possiblePhone.startsWith("972") || possiblePhone.startsWith("05"))
    ) {
      phone = possiblePhone;
    }
  }
  if (typeof subscriberId !== "string" && typeof subscriberId !== "number") {
    if (subscriberId) {
      throw new TypeError("Invalid ManyChat subscriber id");
    }
    return null;
  }
  return subscriberId && phone && !phone.startsWith("{{")
    ? { phone, subscriberId }
    : null;
}

/** Keep the existing logged failure for truthy non-text phones (AIO-90). */
function phoneText(value: unknown, expression: string): string | undefined {
  if (!value) {
    return undefined;
  }
  if (typeof value !== "string") {
    throw new TypeError(`${expression}.startsWith is not a function`);
  }
  return value;
}

/** The first subscriber per normalized phone in the chat messages' payloads; a payload that throws is logged and skipped. */
function subscribersFrom(
  messages: Array<{ id: string; raw_provider_data: unknown }>,
): SubscribersMap {
  const subscribersMap: SubscribersMap = new Map();
  for (const message of messages) {
    try {
      const subscriber = subscriberOf(message.raw_provider_data);
      if (subscriber) {
        const normalizedPhone = normalizePhone(subscriber.phone);
        if (normalizedPhone && !subscribersMap.has(normalizedPhone)) {
          subscribersMap.set(normalizedPhone, subscriber);
        }
      }
    } catch (error) {
      console.error(
        "⚠️ Error parsing provider data for message:",
        message.id,
        error,
      );
    }
  }
  return subscribersMap;
}

/** The subscribers in the given tenants' chat messages that carry provider data, or the 500 response to send. */
export async function loadSubscribers(
  db: Db,
  tenantIds: Array<string>,
): Promise<SubscribersMap | Response> {
  // tenant-scope: the tenant and the tenants owning its shared-agency clients.
  const { data: messages, error: messagesError } = await db
    .from("chat_messages")
    .select("id, client_id, raw_provider_data, tenant_id")
    .in("tenant_id", tenantIds)
    .not("raw_provider_data", "is", null);
  if (messagesError) {
    console.error("❌ Error fetching messages:", messagesError);
    return json({ error: "Failed to fetch messages" }, 500);
  }
  return subscribersFrom(messages || []);
}
