/** Titles of the conversations a meeting summary runs in; the app keeps them out of the chat list. */
const PREFIX = "סיכום פגישה · ";
const TITLE_MAX = 60;

/** The title of the conversation that summarizes this meeting. */
export function summaryConversationTitle(targetName: string): string {
  return `${PREFIX}${targetName}`.slice(0, TITLE_MAX);
}

/** Whether a conversation is an automatic meeting summary, by its title. */
export function isSummaryConversation(
  title: string | null | undefined,
): boolean {
  return title?.startsWith(PREFIX) ?? false;
}
