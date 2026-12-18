// Asks trigger-automation to send one follow-up notification to one
// recipient, and reads whether it was delivered.
import type { ClientRow, NotificationType, Recipient } from "./client-row.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

/** Delivered, not delivered (with trigger-automation's body), or a throw. */
export async function invokeNotification(
  client: ClientRow,
  triggerType: NotificationType,
  recipient: Recipient,
  assigneeNames: Array<string>,
) {
  const response = await fetch(
    `${SUPABASE_URL}/functions/v1/trigger-automation`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      },
      body: JSON.stringify({
        trigger_type: triggerType,
        data: {
          client_id: client.id,
          tenant_id: client.tenant_id,
          recipient_phone: recipient.phone,
          recipient_name: recipient.full_name,
          assignee_names: assigneeNames,
        },
      }),
    },
  );
  const body = await response.json().catch(() => ({}));
  if (!response.ok && response.status !== 202) {
    throw new Error(
      body?.reason ||
        body?.error ||
        `trigger-automation returned ${response.status}`,
    );
  }
  if (body?.sent === true) {
    return { delivered: true, body };
  }
  if (body?.handled === true && body?.sent === false) {
    return { delivered: false, body };
  }
  if (body?.success === true) {
    const delivered =
      Array.isArray(body.results) &&
      body.results.some(
        (result: { success?: unknown } | null) => result?.success === true,
      );
    return { delivered, body };
  }
  throw new Error(
    body?.reason ||
      body?.error ||
      "client follow-up notification was not handled",
  );
}
