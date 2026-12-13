import type { DbClient } from "../../_shared/supabase-clients.ts";
import { approvalShortCode } from "../approvals/codes.ts";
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
    `כדי לאשר, כתוב לכרמן: "כן ${approvalShortCode(queued.approvalId)}". אפשר גם מהפעמון באפליקציה.`,
  );
  return lines.join("\n");
}

/** How long the WhatsApp notice may hold up the queued answer. */
const NOTIFY_TIMEOUT_MS = 5000;

/**
 * The requester's own WhatsApp number: the active campaigner of this tenant
 * that their profile points at. Null when there is none; never a phone a
 * report list or a fallback picks.
 */
export async function requesterPhone(
  db: DbClient,
  queued: Pick<QueuedApproval, "tenantId" | "userId">,
): Promise<string | null> {
  const profile = await db
    .from("profiles")
    .select("campaigner_id")
    .eq("id", queued.userId)
    .maybeSingle();
  const campaignerId = profile.data?.campaigner_id;
  if (profile.error || !campaignerId) {
    return null;
  }
  const campaigner = await db
    .from("campaigners")
    .select("phone")
    .eq("id", campaignerId)
    .eq("tenant_id", queued.tenantId)
    .eq("active", true)
    .maybeSingle();
  const phone = campaigner.data?.phone?.replace(/\D/g, "") ?? "";
  return campaigner.error || !phone ? null : phone;
}

/**
 * Sends the approval request to the requester through claude-notify (Lilo's
 * line), addressed to their own number. True only when claude-notify says sent.
 */
export function whatsAppApprovalNotifier(
  env: (name: string) => string | undefined = (name) => Deno.env.get(name),
  fetchImpl: typeof fetch = fetch,
) {
  return async (db: DbClient, queued: QueuedApproval): Promise<boolean> => {
    const url = env("SUPABASE_URL") || "";
    const key = env("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (!url || !key) {
      return false;
    }
    try {
      const chatId = await requesterPhone(db, queued);
      if (!chatId) {
        console.warn("[direct-tool] approval notify: requester has no phone");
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
          message: approvalMessage(queued),
        }),
        signal: AbortSignal.timeout(NOTIFY_TIMEOUT_MS),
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
  };
}
