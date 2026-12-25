// The tools a member's own Claude answers with: one per place a message can come from.
import {
  APP_CHAT_REPLY_TOOL,
  appChatReply,
  appChatReplyToolDef,
} from "./app-chat-reply.ts";
import type { Ctx } from "./store.ts";
import {
  WHATSAPP_REPLY_TOOL,
  whatsappReply,
  whatsappReplyToolDef,
} from "./whatsapp-reply.ts";

type ReplyHandler = (
  ctx: Ctx,
  args: Record<string, unknown>,
) => Promise<unknown>;

export const REPLY_TOOL_DEFS = [whatsappReplyToolDef, appChatReplyToolDef];

const HANDLERS: Record<string, ReplyHandler> = {
  [WHATSAPP_REPLY_TOOL]: whatsappReply,
  [APP_CHAT_REPLY_TOOL]: appChatReply,
};

/** The reply tool of this name, or null when the name is not one. */
export function replyHandler(name: string): ReplyHandler | null {
  return Object.hasOwn(HANDLERS, name) ? HANDLERS[name] : null;
}
