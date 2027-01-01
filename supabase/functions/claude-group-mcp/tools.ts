/**
 * The tools of a WhatsApp group's Claude run: read the group's recent messages, answer there,
 * and hand its message to the project that does the group's work.
 * The group always comes from the request's key, never from an argument.
 */
import type { CarmenWaNotify } from "../_shared/carmen-session-identity.ts";
import { sendWhatsAppAnswer } from "../_shared/project-routes/whatsapp.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { MAX_REPLY_CHARS } from "./tool-defs.ts";
import { handOverWork } from "./work.ts";
import { groupMessages } from "../_shared/project-routes/group-messages.ts";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KEY_RE = /^[0-9a-f]{36}$/;

const REFUSED = {
  error: "this request is closed (wrong key, expired or answered 5 times)",
};

const NO_WORK = {
  error:
    "nothing was handed over: wrong or expired key, no work project here, or already handed over twice",
};

/** The request and key every tool takes, as the database functions name them. */
type RequestKey = { p_request_id: string; p_reply_key: string };

/** The call's request and key, or null when either is not shaped like one. */
function requestKey(args: Record<string, unknown>): RequestKey | null {
  const requestId = String(args.request_id ?? "").trim();
  const replyKey = String(args.reply_key ?? "").trim();
  return UUID_RE.test(requestId) && KEY_RE.test(replyKey)
    ? { p_request_id: requestId, p_reply_key: replyKey }
    : null;
}

/** Runs the named tool for the group its key opens; throws when the database or line fails. */
export async function callGroupTool(
  sb: DbClient,
  name: string,
  args: Record<string, unknown>,
  send: typeof sendWhatsAppAnswer = sendWhatsAppAnswer,
): Promise<unknown> {
  const key = requestKey(args);
  if (!key) {
    return { error: "request_id or reply_key is not valid" };
  }
  switch (name) {
    case "group_messages":
      return await readMessages(sb, key);
    case "group_reply":
      return await reply(sb, key, String(args.text ?? "").trim(), send);
    case "group_work":
      return await work(sb, key);
    default:
      return { error: "tool not available" };
  }
}

/** The recent messages of the key's group. */
async function readMessages(sb: DbClient, key: RequestKey): Promise<unknown> {
  const { data, error } = await sb.rpc("claude_group_request_chat", key);
  if (error) {
    throw new Error(`request lookup: ${error.message}`);
  }
  const chat = data?.[0];
  if (!chat) {
    console.warn(
      `[claude-group-mcp] read refused for request ${key.p_request_id}`,
    );
    return REFUSED;
  }
  return { messages: await groupMessages(sb, chat) };
}

/** Sends the answer to the key's group, through the line its message arrived on. */
async function reply(
  sb: DbClient,
  key: RequestKey,
  text: string,
  send: typeof sendWhatsAppAnswer,
): Promise<unknown> {
  if (!text) {
    return { error: "text is empty" };
  }
  if (text.length > MAX_REPLY_CHARS) {
    return { error: `text is longer than ${MAX_REPLY_CHARS} characters` };
  }
  if (text.includes(key.p_reply_key)) {
    return { error: "the answer holds the reply_key, take it out" };
  }
  const { data, error } = await sb.rpc("claude_group_request_reply", key);
  if (error) {
    throw new Error(`request reply: ${error.message}`);
  }
  const opened = data?.[0];
  if (!opened) {
    console.warn(
      `[claude-group-mcp] reply refused for request ${key.p_request_id}`,
    );
    return REFUSED;
  }
  const target = opened.reply_whatsapp as unknown as CarmenWaNotify;
  const sent = await send(sb, target, text);
  return sent
    ? { ok: true, sent: true }
    : { error: "the WhatsApp send failed" };
}

/** Hands the key's message to the project that does its group's work. */
async function work(sb: DbClient, key: RequestKey): Promise<unknown> {
  const { data, error } = await sb.rpc("claude_group_request_work", key);
  if (error) {
    throw new Error(`request work: ${error.message}`);
  }
  const opened = data?.[0];
  if (!opened) {
    console.warn(
      `[claude-group-mcp] work refused for request ${key.p_request_id}`,
    );
    return NO_WORK;
  }
  return await handOverWork(sb, key.p_request_id, opened);
}
