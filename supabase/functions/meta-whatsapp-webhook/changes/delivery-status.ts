// Delivery statuses of messages we sent: each is recorded on the stored
// message when it moves the status forward. A failure also marks the
// automation run that sent it as undelivered.
import { shouldApplyDeliveryStatus } from "../../_shared/meta-whatsapp.ts";
import type { Json } from "../../_shared/database.types.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { DeliveryStatus, LineChange } from "../request/line-change.ts";
import { timestampIso } from "../timestamp.ts";

/** Applies every status in the change. */
export async function applyDeliveryStatuses(change: LineChange): Promise<void> {
  for (const status of change.value.statuses ?? []) {
    await applyDeliveryStatus(change, status);
  }
}

/** Records one status on its message; unknown messages are skipped. */
async function applyDeliveryStatus(
  { admin, integration }: LineChange,
  status: DeliveryStatus,
): Promise<void> {
  const wamid = String(status.id ?? "");
  if (!wamid) {
    return;
  }
  const { data: sentMessage, error: sentMessageError } = await admin
    .from("chat_messages")
    .select("id,raw_provider_data")
    .eq("tenant_id", integration.tenant_id)
    .eq("raw_provider_data->>idMessage", wamid)
    .limit(1)
    .maybeSingle();
  if (sentMessageError) {
    throw sentMessageError;
  }
  if (!sentMessage) {
    return;
  }
  const rawProviderData = (sentMessage.raw_provider_data ?? {}) as Record<
    string,
    Json | undefined
  >;
  if (
    !shouldApplyDeliveryStatus(rawProviderData.delivery_status, status.status)
  ) {
    return;
  }
  const failure = Array.isArray(status.errors)
    ? (status.errors[0] ?? null)
    : null;
  const { error: statusUpdateError } = await admin
    .from("chat_messages")
    .update({
      raw_provider_data: {
        ...rawProviderData,
        delivery_status: String(status.status),
        delivery_status_at: timestampIso(status.timestamp),
        delivery_error: failure,
        delivery_conversation: status.conversation ?? null,
      },
    })
    .eq("id", sentMessage.id);
  if (statusUpdateError) {
    throw statusUpdateError;
  }
  if (failure) {
    await markRunUndelivered(admin, wamid, failure);
  }
}

/**
 * Meta answers the send call with an id before it decides whether the message
 * can go out, so the automation run that sent it was already logged green.
 */
async function markRunUndelivered(
  admin: DbClient,
  wamid: string,
  failure: Json,
): Promise<void> {
  console.error("Meta WhatsApp delivery failed", { wamid, error: failure });
  const { error: logMarkError } = await admin.rpc(
    "mark_automation_log_delivery_failure",
    { p_provider_message_id: wamid, p_error: failure },
  );
  if (logMarkError) {
    console.error("Failed to mark automation log as undelivered", {
      wamid,
      error: logMarkError,
    });
  }
}
