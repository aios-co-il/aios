// The tools a member's own Claude answers with: one per place a message can come from, its files,
// and the one conversation they have in all those places.
import {
  APP_CHAT_REPLY_TOOL,
  appChatReply,
  appChatReplyToolDef,
} from "./app-chat-reply.ts";
import { VIEW_PICTURE_TOOL } from "../_shared/claude-byo/fired-text.ts";
import { projectFileStore } from "../_shared/project-routes/files.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import {
  FILE_TOOL_DEFS,
  UPLOAD_FILE_TOOL,
  uploadFileToSend,
  viewPicture,
} from "./file-tools.ts";
import type { Ctx } from "./store.ts";
import {
  logThread,
  readThread,
  THREAD_LOG_TOOL,
  THREAD_READ_TOOL,
  THREAD_TOOL_DEFS,
} from "./thread-tools.ts";
import {
  WHATSAPP_REPLY_TOOL,
  whatsappReply,
  whatsappReplyToolDef,
} from "./whatsapp-reply.ts";

type ReplyHandler = (
  ctx: Ctx,
  args: Record<string, unknown>,
) => Promise<unknown>;

export const REPLY_TOOL_DEFS = [
  whatsappReplyToolDef,
  appChatReplyToolDef,
  ...FILE_TOOL_DEFS,
  ...THREAD_TOOL_DEFS,
];

const HANDLERS: Record<string, ReplyHandler> = {
  [WHATSAPP_REPLY_TOOL]: whatsappReply,
  [APP_CHAT_REPLY_TOOL]: appChatReply,
  [UPLOAD_FILE_TOOL]: (ctx, args) =>
    uploadFileToSend(serviceClient(), ctx, args),
  [VIEW_PICTURE_TOOL]: (ctx, args) =>
    viewPicture(projectFileStore(serviceClient()), ctx, args),
  [THREAD_READ_TOOL]: readThread,
  [THREAD_LOG_TOOL]: logThread,
};

/** The reply tool of this name, or null when the name is not one. */
export function replyHandler(name: string): ReplyHandler | null {
  return Object.hasOwn(HANDLERS, name) ? HANDLERS[name] : null;
}
