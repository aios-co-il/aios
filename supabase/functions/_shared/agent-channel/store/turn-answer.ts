/**
 * Whether a conversation's `messages` already hold this answer in their last turn, that is
 * after the last user message. A run saves its turn there first, and the answer may then
 * arrive again with the words streamed before it, or as the part a browser step added to it.
 */
export function holdsTurnAnswer(
  messages: ReadonlyArray<unknown>,
  answer: string,
): boolean {
  const text = answer.trim();
  for (const message of [...messages].reverse()) {
    const { role, content } = (message ?? {}) as {
      role?: unknown;
      content?: unknown;
    };
    if (role === "user") {
      return false;
    }
    const saved = typeof content === "string" ? content.trim() : "";
    if (
      role === "assistant" &&
      saved &&
      (saved.endsWith(text) || text.endsWith(saved))
    ) {
      return true;
    }
  }
  return false;
}
