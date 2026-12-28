/** Which of an org's own Claude routes a private WhatsApp message wakes. Pure. */
import {
  LEADING_GREETING,
  LEADING_VOICE_MARKER,
} from "../project-routes/match.ts";
import { phoneListed } from "../project-routes/phones.ts";

/** A routine route of the org, as tenant_claude_routes holds it. */
export type TenantClaudeRoute = {
  id: string;
  wake_word: string;
  allowed_phones: Array<string>;
  /** The routine's connection: who connected it, and its line (null: any line of the org). */
  link: { integration_id: string | null; user_id: string } | null;
};

const WORD_END = /^[\s,.:;!?،-]/;

/** Carmen's name as people write it and as speech-to-text hears it. */
const CARMEN_NAME = /^[כק]א?רמן/u;

/** The routes that answer on this line, those connected to it before the any-line ones. */
export function routesOnLine<Route extends TenantClaudeRoute>(
  routes: ReadonlyArray<Route>,
  integrationId: string,
): Array<Route> {
  const own = routes.filter((r) => r.link?.integration_id === integrationId);
  const anyLine = routes.filter((r) => r.link && !r.link.integration_id);
  return [...own, ...anyLine];
}

/**
 * The route the message wakes and the message without its wake word, or null. The sender must
 * be one of the route's phones and the text must open with its word, whatever its case; a voice
 * note's 🎤 and a greeting before the word ("היי כרמן") are read past.
 */
export function matchTenantClaudeRoute(
  routes: ReadonlyArray<TenantClaudeRoute>,
  senderPhone: string,
  text: string,
): { route: TenantClaudeRoute; message: string } | null {
  const trimmed = text
    .replace(LEADING_VOICE_MARKER, "")
    .replace(LEADING_GREETING, "")
    .trim();
  for (const route of routes) {
    if (!phoneListed(senderPhone, route.allowed_phones)) {
      continue;
    }
    const length = wakeWordLength(trimmed, route.wake_word.trim());
    const rest = trimmed.slice(length);
    if (length > 0 && (!rest || WORD_END.test(rest))) {
      return { route, message: rest.replace(/^[\s,.:;!?،-]+/, "").trim() };
    }
  }
  return null;
}

/** How many letters of the text are the wake word opening it; 0 when it does not. */
function wakeWordLength(text: string, word: string): number {
  if (CARMEN_NAME.exec(word)?.[0] === word) {
    return CARMEN_NAME.exec(text)?.[0].length ?? 0;
  }
  return text.slice(0, word.length).toLowerCase() === word.toLowerCase()
    ? word.length
    : 0;
}
