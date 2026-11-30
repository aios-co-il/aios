import { z } from "npm:zod@3.25.76";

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
