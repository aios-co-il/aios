// One follow-up notification to every recipient: claim the marker once, send
// to each, and give the claim back when none was delivered.
import type {
  ClientRow,
  Marker,
  NotificationType,
  Recipient,
  WorkerClient,
} from "./client-row.ts";
import { claimMarker, releaseMarker } from "./markers.ts";
import { invokeNotification } from "./notify.ts";

/** The per-recipient results; a client with no recipients just consumes it. */
export async function notifyRecipients(
  supabase: WorkerClient,
  client: ClientRow,
  triggerType: NotificationType,
  marker: Marker,
  recipients: Array<Recipient>,
  assigneeNames: Array<string>,
) {
  if (!recipients.length) {
    const claimedAt = await claimMarker(supabase, client.id, marker);
    if (claimedAt) {
      client[marker] = claimedAt;
    }
    return [
      {
        client_id: client.id,
        trigger_type: triggerType,
        skipped: "no recipients with phone",
      },
    ];
  }

  const claimedAt = await claimMarker(supabase, client.id, marker);
  if (!claimedAt) {
    return [
      {
        client_id: client.id,
        trigger_type: triggerType,
        skipped: "already claimed",
      },
    ];
  }

  const results: Array<unknown> = [];
  let deliveredCount = 0;
  try {
    for (const recipient of recipients) {
      const result = await invokeNotification(
        client,
        triggerType,
        recipient,
        assigneeNames,
      );
      results.push({
        client_id: client.id,
        trigger_type: triggerType,
        recipient_id: recipient.id,
        sent: result.delivered,
        skipped: result.delivered
          ? undefined
          : result.body?.reason || "no notification channel configured",
      });
      if (result.delivered) {
        deliveredCount += 1;
      }
    }
    if (deliveredCount === 0) {
      await releaseMarker(supabase, client.id, marker, claimedAt);
      client[marker] = null;
    } else {
      client[marker] = claimedAt;
    }
  } catch (error) {
    await releaseMarker(supabase, client.id, marker, claimedAt);
    throw error;
  }
  return results;
}
