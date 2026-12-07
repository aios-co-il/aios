/**
 * Which of a user's Claude projects a message names (aios#1624). Pure: run-ai-agent's trigger
 * stage, Carmen's contact_project tool and the WhatsApp private-chat hand-off share it.
 */

import type { ProjectRoute } from "./route.ts";

export type { ProjectRoute };

/** What separates a trigger word from the message: space, punctuation or a dash. */
const SEPARATOR = "[\\s,:.!?\\-–—]";

/** The 🎤 a transcribed WhatsApp voice note opens with (wa-voice-resolve VOICE_MARKER), read past. */
const LEADING_VOICE_MARKER = /^\s*🎤\s*/u;

/** Carmen's name opening the message ("מיני מי CTO …", "היי כרמן, PA …"), read past. */
const LEADING_ADDRESS = new RegExp(
  `^\\s*(?:היי\\s+)?(?:כרמן|מיני\\s?מי)(?=$|${SEPARATOR})${SEPARATOR}*`,
  "iu",
);

/**
 * The project a message starts with ("PA תבדוק...", "cto: ...", or an alias such as "סי טי או")
 * and the text after it; a voice note's 🎤 is read past. The word alone still reaches the
 * project, as the word itself, so the project can answer. Null when no route's word or alias
 * opens the message.
 */
export function parseProjectTrigger(
  message: string,
  routes: ReadonlyArray<ProjectRoute>,
): { route: ProjectRoute; content: string } | null {
  const text = message
    .replace(LEADING_VOICE_MARKER, "")
    .replace(LEADING_ADDRESS, "");
  for (const route of routes) {
    const opening = leadingName(text, [route.trigger_word, ...route.aliases]);
    if (opening === null) {
      continue;
    }
    const content = text.slice(opening).trim() || text.trim();
    return { route, content };
  }
  return null;
}

/** The length of the name (and separators) opening the text, or null when none of the names does. */
function leadingName(
  text: string,
  names: ReadonlyArray<string>,
): number | null {
  for (const name of names) {
    if (!name.trim()) {
      continue;
    }
    const word = escapeRegExp(name.trim()).replace(/\s+/g, "\\s+");
    const match = text.match(
      new RegExp(`^\\s*${word}(?=$|${SEPARATOR})${SEPARATOR}*`, "iu"),
    );
    if (match) {
      return match[0].length;
    }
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
