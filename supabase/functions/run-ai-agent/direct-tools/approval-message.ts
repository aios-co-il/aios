import type { DbClient } from "../../_shared/supabase-clients.ts";
import { fileLines } from "../approvals/file-lines.ts";
import { approvalShortCode } from "../approvals/codes.ts";
import { requesterPhone } from "./approver-phone.ts";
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
  if (Array.isArray(args.phones)) {
    lines.push(`יעד: רשימה של ${args.phones.length} מספרים`);
  }
  if (text) {
    const body = text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text;
    lines.push("", "הנוסח:", body);
  }
  lines.push(
    ...fileLines(args.files),
    "",
    `כדי לאשר, כתוב לכרמן: "כן ${approvalShortCode(queued.approvalId)}". אפשר גם מהפעמון באפליקציה.`,
  );
  return lines.join("\n");
}

/** How long the WhatsApp notice may hold up the queued answer. */
const NOTIFY_TIMEOUT_MS = 5000;

type Env = (name: string) => string | undefined;

/**
 * Sends the approval request to the requester through claude-notify (Lilo's
 * line), addressed to their own number, when they may approve it. The whole
 * flow (lookups and send) is bounded by timeoutMs. True only when sent.
 */
export function whatsAppApprovalNotifier(
  env: Env = (name) => Deno.env.get(name),
  fetchImpl: typeof fetch = fetch,
  timeoutMs = NOTIFY_TIMEOUT_MS,
) {
  return whatsAppRequesterNotifier(approvalMessage, env, fetchImpl, timeoutMs);
}

/**
 * Sends messageFor(call) to the requester's own number through claude-notify,
 * on the same terms as the approval request. True only when sent.
 */
export function whatsAppRequesterNotifier(
  messageFor: (queued: QueuedApproval) => string,
  env: Env = (name) => Deno.env.get(name),
  fetchImpl: typeof fetch = fetch,
  timeoutMs = NOTIFY_TIMEOUT_MS,
) {
  return (db: DbClient, queued: QueuedApproval): Promise<boolean> => {
    const deadline = AbortSignal.timeout(timeoutMs);
    return withDeadline(send(db, queued, deadline), deadline, timeoutMs);
  };

  async function send(
    db: DbClient,
    queued: QueuedApproval,
    deadline: AbortSignal,
  ): Promise<boolean> {
    const url = env("SUPABASE_URL") || "";
    const key = env("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (!url || !key) {
      return false;
    }
    try {
      const chatId = await requesterPhone(db, queued);
      if (!chatId) {
        console.warn(
          "[direct-tool] approval notify: no approver phone for the requester",
        );
        return false;
      }
      if (deadline.aborted) {
        return false;
      }
      const res = await fetchImpl(`${url}/functions/v1/claude-notify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          tenant_id: queued.tenantId,
          chat_id: chatId,
          message: messageFor(queued),
        }),
        signal: deadline,
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || body?.sent !== true) {
        console.warn(
          `[direct-tool] approval notify not sent (${res.status}, ${body?.status ?? "?"})`,
        );
        return false;
      }
      return true;
    } catch (e) {
      console.warn(`[direct-tool] approval notify failed: ${String(e)}`);
      return false;
    }
  }
}

/**
 * The task's answer, or false once the deadline fires (a warning is logged).
 * The task shares the same signal, so it sends nothing after the deadline.
 */
function withDeadline(
  task: Promise<boolean>,
  deadline: AbortSignal,
  ms: number,
): Promise<boolean> {
  let resolveLate: (value: boolean) => void = () => {};
  function onAbort() {
    console.warn(`[direct-tool] approval notify timed out after ${ms}ms`);
    resolveLate(false);
  }
  const late = new Promise<boolean>((resolve) => {
    resolveLate = resolve;
    if (deadline.aborted) {
      onAbort();
    } else {
      deadline.addEventListener("abort", onAbort, { once: true });
    }
  });
  return Promise.race([task, late]).finally(() =>
    deadline.removeEventListener("abort", onAbort),
  );
}
