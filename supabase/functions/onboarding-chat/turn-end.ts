/** Whether the chat ends on this turn, and with which words. Pure. */
import { openQuestionKeys, type QuestionSet } from "./config.ts";
import type { OnboardingAnswer } from "./llm.ts";

/** The last message when the model's own did not close the chat. */
export const THANKS_REPLY =
  "תודה רבה על הזמן ועל השיתוף! אני והצוות נעבור על הכל ונבנה על פי זה תוכנית.";

/** The reply to send and whether the chat is over once it is sent. */
export interface TurnEnd {
  reply: string;
  ends: boolean;
}

/**
 * The chat ends when every question has an answer or the model closes it, but never on a message
 * that still asks something: the visitor gets one more turn to answer. When everything was already
 * answered before this turn, that extra turn is used up, so a further question is replaced by the
 * thank-you.
 */
export function turnEnd(
  set: QuestionSet,
  before: Record<string, string>,
  after: Record<string, string>,
  answer: OnboardingAnswer,
): TurnEnd {
  const complete = openQuestionKeys(set, after).length === 0;
  if (!complete && !answer.done) {
    return { reply: answer.reply, ends: false };
  }
  if (!answer.reply.includes("?")) {
    return { reply: withThanks(answer.reply), ends: true };
  }
  const wasComplete = openQuestionKeys(set, before).length === 0;
  return wasComplete
    ? { reply: THANKS_REPLY, ends: true }
    : { reply: answer.reply, ends: false };
}

/** The closing message, with a thank-you when it has none. */
function withThanks(reply: string): string {
  return reply.includes("תודה") ? reply : `${reply}\n\nתודה רבה!`;
}
