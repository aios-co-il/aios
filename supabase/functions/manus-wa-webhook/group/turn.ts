import type { VoiceResolveResult } from "../voice/types.ts";
import type { GroupAuthor } from "./author.ts";

/** A group message on its way: its group, owning tenant, text and author. */
export type GroupTurn = GroupAuthor & {
  groupChatId: string;
  groupTenantId: string;
  messageId: string;
  messageText: string;
  voiceMeta: VoiceResolveResult["voiceMeta"];
  resolvedGroupMsg: VoiceResolveResult;
  senderName: string | null;
};
