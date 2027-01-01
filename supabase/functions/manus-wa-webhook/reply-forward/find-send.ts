// Which message, sent for a person from this line, a private reply answers.
import { isRecord } from "../../_shared/is-record.ts";
import { phoneListed } from "../../_shared/project-routes/phones.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { USER_SEND_TOOLS } from "../../_shared/user-sends/tools.ts";
import { listSentAt } from "./list-send.ts";
import { phoneForms } from "./phone-forms.ts";

/** A reply later than this is a new conversation. */
const REPLY_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SENDS = 50;
/** A quote shorter than this fits too many messages to name one. */
const MIN_QUOTE_CHARS = 4;

export type Reply = {
  tenantId: string;
  integrationId: string;
  /** The replier's phone, as the webhook resolved it. */
  phone: string;
  /** The text the reply quotes, when it quotes one. */
  quotedBody: string | null;
  /** The gateway's payload, which names the chat and the picture or file that came with it. */
  payload: unknown;
};

export type AnsweredSend = {
  /** Who it was sent for. */
  userId: string;
  message: string;
  sentAt: string;
  /** The staff member it went to, as the tool named them. */
  recipientName: string | null;
};

/**
 * The send the reply quotes, else the last one, as long as nothing else went out to that phone on
 * this line since: after an alert, Carmen's own answer or a typed message, the next words answer
 * that instead.
 */
export async function findAnsweredSend(
  db: DbClient,
  reply: Reply,
  now: number = Date.now(),
): Promise<AnsweredSend | null> {
  const sends = await sendsTo(db, reply, now);
  const quoted = sends.find((send) => quotes(reply.quotedBody, send.message));
  if (quoted) {
    return quoted;
  }
  const last = sends[0];
  return last && !(await wroteSince(db, reply, last)) ? last : null;
}

/** The messages sent for people from this line to this phone, newest first. */
async function sendsTo(
  db: DbClient,
  reply: Reply,
  now: number,
): Promise<Array<AnsweredSend>> {
  // Stored phones vary in form ("050-123-4567", "+972…"); the exact match is made below.
  const ending = reply.phone.replace(/\D/g, "").slice(-4);
  const { data, error } = await db
    .from("agent_approval_queue")
    .select(
      "requested_by, tool_name, tool_input, execution_result, created_at, executed_at",
    )
    .eq("tenant_id", reply.tenantId)
    .in("tool_name", [...USER_SEND_TOOLS])
    .in("status", ["executing", "executed"])
    .gte("created_at", new Date(now - REPLY_WINDOW_MS).toISOString())
    .or(
      `tool_input->>phone.like.*${ending},execution_result->>phone.like.*${ending},tool_name.eq.send_whatsapp_list`,
    )
    .order("created_at", { ascending: false })
    .limit(MAX_SENDS);
  if (error) {
    throw new Error(`sends to the replier: ${error.message}`);
  }

  const sends: Array<AnsweredSend> = [];
  for (const row of data ?? []) {
    const input = isRecord(row.tool_input) ? row.tool_input : {};
    const result = isRecord(row.execution_result) ? row.execution_result : {};
    const line = textOf(result.integration_id) ?? textOf(input.integrationId);
    if (!row.requested_by || (line && line !== reply.integrationId)) {
      continue;
    }
    const broadcast = textOf(result.broadcast_id);
    const sentAt =
      row.tool_name === "send_whatsapp_list"
        ? broadcast && (await listSentAt(db, reply, broadcast))
        : phoneListed(reply.phone, [
            textOf(result.phone) ?? textOf(input.phone) ?? "",
          ]) &&
          (row.executed_at ?? row.created_at);
    if (sentAt) {
      sends.push({
        userId: row.requested_by,
        message: textOf(input.message) ?? textOf(input.message_text) ?? "",
        sentAt,
        recipientName: textOf(result.staff_name),
      });
    }
  }
  return sends.sort((a, b) => Date.parse(b.sentAt) - Date.parse(a.sentAt));
}

/**
 * Whether anything but the send itself went out to the phone on this line after it. A message typed
 * on the line's own phone may be stored with no phone, so it is found by the chat it shares.
 */
async function wroteSince(
  db: DbClient,
  reply: Reply,
  send: AnsweredSend,
): Promise<boolean> {
  const chat = lidChat(reply.payload);
  const sameChat = [
    ...phoneForms(reply.phone.replace(/\D/g, "")).map(
      (phone) => `sender_phone.eq.${phone}`,
    ),
    ...(chat ? [`raw_provider_data->>chatId.eq.${chat}`] : []),
  ];
  const { data, error } = await db
    .from("chat_messages")
    .select("message_text")
    .eq("tenant_id", reply.tenantId)
    .eq("integration_id", reply.integrationId)
    .eq("direction", "outbound")
    .is("group_id", null)
    .or(sameChat.join(","))
    .gt("created_at", send.sentAt)
    .order("created_at", { ascending: false })
    .limit(MAX_SENDS);
  if (error) {
    throw new Error(`later messages to the replier: ${error.message}`);
  }
  return (data ?? []).some(
    (row) => squeezed(row.message_text) !== squeezed(send.message),
  );
}

/** The chat's WhatsApp id when it hides the phone ("…@lid"), else null. */
function lidChat(payload: unknown): string | null {
  const chat = isRecord(payload) ? textOf(payload.chatId) : null;
  return chat && /^\d+@lid$/.test(chat) ? chat : null;
}

/** Whether the quoted text is this message, or the start of it when the line cut it. */
function quotes(quotedBody: string | null, message: string): boolean {
  const quoted = squeezed(quotedBody).replace(/(?:…|\.\.\.)$/, "");
  return (
    quoted.length >= MIN_QUOTE_CHARS && squeezed(message).startsWith(quoted)
  );
}

/** The text on one line with single spaces, to compare two copies of a message. */
function squeezed(text: string | null): string {
  return (text ?? "").replace(/\s+/g, " ").trim();
}

/** A non-empty string field, or null. */
function textOf(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
