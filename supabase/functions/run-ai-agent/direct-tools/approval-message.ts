import type { QueuedApproval } from "./queue-approval.ts";

const TEXT_KEYS = ["message_text", "message", "text", "caption", "content"];
const TARGET_KEYS = [
  "contact_type",
  "contact_id",
  "phone",
  "chat_id",
  "group_id",
];
const MAX_TEXT = 1200;

/** The WhatsApp text that asks David to approve one queued call. */
export function approvalMessage(queued: QueuedApproval): string {
  const { args } = queued;
  const text = TEXT_KEYS.map((key) => args[key]).find(
    (value): value is string => typeof value === "string" && !!value.trim(),
  );
  const target = TARGET_KEYS.filter(
    (key) => typeof args[key] === "string" && args[key],
  )
    .map((key) => `${key}: ${String(args[key])}`)
    .join(", ");
  const lines = [
    `🔐 בקשת אישור: ${queued.caller} רוצה להפעיל את ${queued.name}.`,
  ];
  if (target) {
    lines.push(`יעד: ${target}`);
  }
  if (text) {
    const body = text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text;
    lines.push("", "הנוסח:", body);
  }
  lines.push(
    "",
    `כדי לאשר, כתוב: "כרמן, מאשר" (בקשה ${queued.approvalId.slice(0, 8)}). אפשר גם מהפעמון באפליקציה.`,
  );
  return lines.join("\n");
}

/** Sends the approval request to David through claude-notify (Lilo's line). */
export function whatsAppApprovalNotifier(
  env: (name: string) => string | undefined = (name) => Deno.env.get(name),
  fetchImpl: typeof fetch = fetch,
) {
  return async (queued: QueuedApproval): Promise<void> => {
    const url = env("SUPABASE_URL") || "";
    const key = env("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (!url || !key) {
      return;
    }
    try {
      const res = await fetchImpl(`${url}/functions/v1/claude-notify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          tenant_id: queued.tenantId,
          message: approvalMessage(queued),
        }),
      });
      if (!res.ok) {
        console.warn(`[direct-tool] approval notify ${res.status}`);
      }
    } catch (e) {
      console.warn(`[direct-tool] approval notify failed: ${String(e)}`);
    }
  };
}
