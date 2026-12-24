/**
 * The project the system chat is pointed at: a Claude project picked beside the composer
 * (aios#1624 routes). The server already routes a message that opens with a project's
 * trigger word, so the pick only adds that word to what the chat sends; what the person
 * sees is the text they typed. Pure.
 */

/** The route fields the picker reads. */
export type PickableRoute = {
  id: string;
  trigger_word: string;
  label: string;
  emoji?: string | null;
  active: boolean;
  purpose: string;
};

/** The routes the picker offers: the user's active chat routes, in the order they were made. */
export function pickableRoutes<T extends PickableRoute>(
  routes: ReadonlyArray<T> | undefined,
): Array<T> {
  return (routes ?? []).filter(
    (route) => route.active && route.purpose === "chat" && !!route.trigger_word,
  );
}

/**
 * What goes to the agent: the message behind the picked project's trigger word. A message
 * with no pick, or one that already opens with the word, goes as it is.
 */
export function withProjectTrigger(
  text: string,
  triggerWord: string | null | undefined,
): string {
  const word = triggerWord?.trim();
  if (!word) {
    return text;
  }
  const opening = text.trimStart().slice(0, word.length);
  if (opening.toLowerCase() === word.toLowerCase()) {
    return text;
  }
  return `${word} ${text}`;
}
