import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  type MemoryOwner,
  rememberForOwner,
  type RememberOutcome,
} from "../_shared/carmen/remember-for-owner.ts";
import type { SharedMemoryItem } from "../_shared/carmen/shared-memory.ts";
import { jerusalemTime } from "../_shared/project-routes/prompt-memory.ts";

/** The parts of a conversation's analysis its owner's projects should know. */
export type ConversationInsight = {
  session_summary: string;
  explicit_instructions: ReadonlyArray<{ instruction: string }>;
  facts: ReadonlyArray<{ fact: string }>;
};

/**
 * One finished app conversation (a call or a typed chat) as an item of the shared memory. It is
 * kept 36 hours, or 30 days when the user asked for something to be done differently from now on.
 */
export function conversationItem(
  conversationId: string,
  endedAt: string,
  insight: ConversationInsight,
): Pick<SharedMemoryItem, "scope" | "key" | "content"> {
  const asks = insight.explicit_instructions.map((i) => i.instruction);
  const facts = insight.facts.map((f) => f.fact);
  return {
    scope: asks.length > 0 ? "medium" : "short",
    key: `talk.${conversationId}`,
    content: [
      `שיחה באפליקציה, ${jerusalemTime(endedAt)}: ${insight.session_summary}`,
      ...asks.map((ask) => `ביקש: ${ask}`),
      ...facts.map((fact) => `נאמר: ${fact}`),
    ].join("\n"),
  };
}

/** Tells the conversation owner's projects what was said, so every channel knows it. */
export function shareConversation(
  db: DbClient,
  owner: MemoryOwner,
  conversation: { id: string; endedAt: string },
  insight: ConversationInsight,
): Promise<RememberOutcome> {
  return rememberForOwner(
    db,
    owner,
    conversationItem(conversation.id, conversation.endedAt, insight),
  );
}
