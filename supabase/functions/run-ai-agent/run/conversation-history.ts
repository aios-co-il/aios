import { z } from "npm:zod@3.25.76";
import { parseReplyKey } from "../../_shared/carmen/reply-recorder.ts";
import type { RunState } from "./state.ts";

const conversationTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.unknown().transform((content) => String(content || "")),
});

export type ConversationTurn = z.output<typeof conversationTurnSchema>;

const historyMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.unknown(),
});

/** User/assistant entries of the history sent to the model, content as stored. */
export function readHistoryMessages(
  history: Array<unknown>,
): Array<z.output<typeof historyMessageSchema>> {
  return history.flatMap((entry) => {
    const message = historyMessageSchema.safeParse(entry);
    return message.success ? [message.data] : [];
  });
}

/** User/assistant turns of a stored or client-sent history; other entries are dropped. */
export function readConversationTurns(value: unknown): Array<ConversationTurn> {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) => {
    const turn = conversationTurnSchema.safeParse(entry);
    return turn.success ? [turn.data] : [];
  });
}

/** The key the web chat gave this turn, under which its answer is saved; null for other callers. */
export function replyKeyOf(run: Pick<RunState, "input">): string | null {
  return parseReplyKey(run.input.bodyJson?.reply_key);
}

/**
 * The stored turns that came before this message. The web chat stores the user's message
 * (agent-channel-send) before it asks for a run, and only that chat sends a reply_key, so its
 * stored history already ends with the message this run adds itself.
 */
export function turnsBeforeMessage(
  run: Pick<RunState, "command_text" | "input">,
  stored: unknown,
): Array<ConversationTurn> {
  const turns = readConversationTurns(stored);
  const last = turns.at(-1);
  const alreadyStored =
    replyKeyOf(run) !== null &&
    last?.role === "user" &&
    last.content.trim() === String(run.command_text ?? "").trim();
  return alreadyStored ? turns.slice(0, -1) : turns;
}
