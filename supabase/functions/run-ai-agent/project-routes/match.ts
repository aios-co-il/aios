/**
 * Which of a user's Claude projects a message names (aios#1624). Pure: run-ai-agent's trigger
 * stage, Carmen's contact_project tool and their tests share it.
 */

/** A carmen_project_routes row, as the server reads it. */
export type ProjectRoute = {
  id: string;
  tenant_id: string;
  owner_user_id: string;
  trigger_word: string;
  aliases: Array<string>;
  label: string;
  description: string | null;
  cloud_session_id: string;
  allowed_phones: Array<string>;
};

/** What separates a trigger word from the message: space, punctuation or a dash. */
const SEPARATOR = "[\\s,:.!?\\-–—]";

/**
 * The project a message starts with ("PA תבדוק...", "cto: ...") and the text after the word.
 * Null when no route's word opens the message, or nothing follows it.
 */
export function parseProjectTrigger(
  text: string,
  routes: ReadonlyArray<ProjectRoute>,
): { route: ProjectRoute; content: string } | null {
  for (const route of routes) {
    const word = escapeRegExp(route.trigger_word);
    const match = text.match(
      new RegExp(`^\\s*${word}(?=$|${SEPARATOR})${SEPARATOR}*`, "i"),
    );
    if (!match) {
      continue;
    }
    const content = text.slice(match[0].length).trim();
    return content ? { route, content } : null;
  }
  return null;
}

/**
 * The route a name means, as Carmen passes it to contact_project ("ה-PA", "שיווק", "CTO").
 * Matches the trigger word, the label or an alias, ignoring case, brackets and a leading "ה".
 */
export function findProjectByName(
  name: string,
  routes: ReadonlyArray<ProjectRoute>,
): ProjectRoute | null {
  const wanted = projectNameKey(name);
  if (!wanted) {
    return null;
  }
  return (
    routes.find((route) =>
      [route.trigger_word, route.label, ...route.aliases].some(
        (candidate) => projectNameKey(candidate) === wanted,
      ),
    ) ?? null
  );
}

/** The comparable form of a project name. */
function projectNameKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[[\]"'״׳]/g, "")
    .replace(/^ה[-־]?(?=\S)/, "")
    .trim();
}

/** The text as a literal inside a regular expression. */
function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
