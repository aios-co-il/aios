/**
 * Which of a user's Claude projects a message names (aios#1624). Pure: run-ai-agent's trigger
 * stage, Carmen's contact_project tool and the WhatsApp private-chat hand-off share it.
 */

import type { ProjectRoute } from "./route-type.ts";

export type { ProjectRoute };

/** What separates a trigger word from the message: space, punctuation or a dash. */
const SEPARATOR = "[\\s,:.!?\\-–—]";

/** The 🎤 a transcribed WhatsApp voice note opens with (wa-voice-resolve VOICE_MARKER), read past. */
export const LEADING_VOICE_MARKER = /^\s*🎤\s*/u;

/** Whether a message is a transcribed WhatsApp voice note (it opens with the 🎤). */
export function isVoiceNoteText(text: string): boolean {
  return LEADING_VOICE_MARKER.test(text);
}

/** A greeting before a project's name ("היי לילו …", the app's "היי לילו" wake phrase), read past. */
export const LEADING_GREETING = new RegExp(
  `^\\s*(?:היי|הי|איי|hey|hi)(?=$|${SEPARATOR})${SEPARATOR}*`,
  "iu",
);

/**
 * How many letters of a one-word name a transcribed voice note's first word must start with to
 * reach that project: speech-to-text hears "היי לילו" as "היי לילאן…" (aios#1671).
 */
const VOICE_PREFIX_LETTERS = 3;

/** How many of a voice note's first words may hold the project's name ("איי, לילו …"). */
const VOICE_NAME_WORDS = 3;

/** Carmen's name opening the message ("מיני מי CTO …", "היי כרמן, PA …"), read past. */
export const LEADING_ADDRESS =
  /^\s*(?:היי\s+)?(?:[כק]א?רמן|מיני\s?מי)(?=$|[\s,:.!?\-–—])[\s,:.!?\-–—]*/iu;

/** Whether the message opens with the assistant's name ("לילו, …", "כרמן, …", "היי מיני מי …"); a 🎤 is read past. */
export function addressesCarmen(message: string): boolean {
  return /^\s*(?:[כק]א?רמן|לילו|מיני\s?מי)(?=$|[\s,:.!?\-–—])/iu.test(
    message.replace(LEADING_VOICE_MARKER, "").replace(LEADING_GREETING, ""),
  );
}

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
  const voiceNote = LEADING_VOICE_MARKER.test(message);
  const addressed = message
    .replace(LEADING_VOICE_MARKER, "")
    .replace(LEADING_ADDRESS, "");
  const ungreeted = addressed.replace(LEADING_GREETING, "");
  const greeted = ungreeted.length < addressed.length;

  for (const text of greeted ? [addressed, ungreeted] : [addressed]) {
    const routed = routeOpening(text, routes);
    if (routed) {
      return routed;
    }
  }
  if (!voiceNote) {
    return null;
  }
  return (
    nameInFirstWords(ungreeted, routes) ??
    (greeted ? misheardName(ungreeted, routes) : null)
  );
}

/** The route whose word or alias opens the text, with the text after it. */
function routeOpening(
  text: string,
  routes: ReadonlyArray<ProjectRoute>,
): { route: ProjectRoute; content: string } | null {
  for (const route of routes) {
    const opening = leadingName(text, [route.trigger_word, ...route.aliases]);
    if (opening !== null) {
      return { route, content: text.slice(opening).trim() || text.trim() };
    }
  }
  return null;
}

/**
 * A voice note's transcript may put a misheard word before the name ("אי, לילו …"): the name
 * as the second or third word routes too, and the words before it are dropped.
 */
function nameInFirstWords(
  text: string,
  routes: ReadonlyArray<ProjectRoute>,
): { route: ProjectRoute; content: string } | null {
  const word = new RegExp(`^\\s*[^\\s,:.!?\\-–—]+${SEPARATOR}*`, "u");
  let rest = text;
  for (let skipped = 1; skipped < VOICE_NAME_WORDS; skipped++) {
    const next = rest.replace(word, "");
    if (next === rest || !next.trim()) {
      return null;
    }
    rest = next;
    const routed = routeOpening(rest, routes);
    if (routed) {
      return routed;
    }
  }
  return null;
}

/**
 * The project a greeted voice note means when its transcript garbled the name: the first word
 * starts with the first letters of a route's one-word name or alias ("לילאן" for "לילו").
 * The garbled word is dropped from what the project gets.
 */
function misheardName(
  text: string,
  routes: ReadonlyArray<ProjectRoute>,
): { route: ProjectRoute; content: string } | null {
  const first = text.trim().split(new RegExp(`${SEPARATOR}+`, "u"))[0] ?? "";
  if (first.length < VOICE_PREFIX_LETTERS) {
    return null;
  }
  const heard = first.toLowerCase();
  for (const route of routes) {
    const names = [route.trigger_word, ...route.aliases].map((name) =>
      name.trim().toLowerCase(),
    );
    const misheard = names.some(
      (name) =>
        name.length >= VOICE_PREFIX_LETTERS &&
        !/\s/.test(name) &&
        heard.startsWith(name.slice(0, VOICE_PREFIX_LETTERS)),
    );
    if (misheard) {
      const content = text
        .trim()
        .slice(first.length)
        .replace(new RegExp(`^${SEPARATOR}+`, "u"), "");
      return { route, content: content.trim() || first };
    }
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
