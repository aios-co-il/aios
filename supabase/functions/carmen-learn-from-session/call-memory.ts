import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  type MemoryOwner,
  rememberForOwner,
  type RememberOutcome,
} from "../_shared/carmen/remember-for-owner.ts";
import type { SharedMemoryItem } from "../_shared/carmen/shared-memory.ts";
import { loadProjectRoutes } from "../_shared/project-routes/route.ts";
import { jerusalemTime } from "../_shared/carmen/shared-memory-time.ts";

/** A conversation, and when its last message was written. */
export type SharedConversation = { id: string; endedAt: string };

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
    key: itemKey(conversationId),
    content: [
      `שיחה באפליקציה, ${jerusalemTime(endedAt)}: ${insight.session_summary}`,
      ...asks.map((ask) => `ביקש: ${ask}`),
      ...facts.map((fact) => `נאמר: ${fact}`),
    ].join("\n"),
  };
}

/** How long after its last message a conversation is still told: the life of a short item. */
const SHARE_WINDOW_MS = 36 * 60 * 60 * 1000;

/**
 * Whether the conversation's shared item is missing or older than its last message: not told
 * yet, a write that failed, or a talk that went on. Only its own user has it told, whoever else
 * may analyze it. Never throws: on a failed read it is not told.
 */
export async function isShareDue(
  db: DbClient,
  callerId: string | null,
  owner: MemoryOwner,
  conversation: SharedConversation,
  now: Date = new Date(),
): Promise<boolean> {
  const endedAt = Date.parse(conversation.endedAt);
  if (
    callerId !== owner.userId ||
    !(now.getTime() - endedAt < SHARE_WINDOW_MS)
  ) {
    return false;
  }
  try {
    const routes = await loadProjectRoutes(db, owner.tenantId, owner.userId);
    if (routes.length === 0) {
      return false;
    }
    const { data, error } = await db
      .from("carmen_shared_memory")
      .select("updated_at")
      .eq("tenant_id", owner.tenantId)
      .eq("user_id", owner.userId)
      .eq("key", itemKey(conversation.id))
      .maybeSingle();
    if (error) {
      throw new Error(error.message);
    }
    return !data || Date.parse(data.updated_at) < endedAt;
  } catch (e) {
    console.error(
      "[carmen-learn] shared memory read failed:",
      e instanceof Error ? e.message : e,
    );
    return false;
  }
}

/**
 * The shared item's key: one per conversation, so a later telling replaces it. The SQL function
 * team_memory_write knows a summary by this `talk.` prefix and makes room for it at the cap.
 */
function itemKey(conversationId: string): string {
  return `talk.${conversationId}`;
}

/** Tells the conversation owner's projects what was said, so every channel knows it. */
export function shareConversation(
  db: DbClient,
  owner: MemoryOwner,
  conversation: SharedConversation,
  insight: ConversationInsight,
): Promise<RememberOutcome> {
  return rememberForOwner(
    db,
    owner,
    conversationItem(conversation.id, conversation.endedAt, insight),
  );
}
