/**
 * The header a project's WhatsApp reply opens with (aios#1624): its symbol and bold label,
 * "📣 *שיווק*", so the chat shows which project answered and never mixes one with Carmen. A
 * reply that quotes such a message goes back to the same project.
 */

/** The symbol of a route that has none. */
export const DEFAULT_PROJECT_EMOJI = "🤖";

/** The header of a reply from this project. */
export function projectHeader(label: string, emoji: string | null): string {
  return `${emoji?.trim() || DEFAULT_PROJECT_EMOJI} *${label}*`;
}

/**
 * The route whose reply the user quoted, or null. The older "[label]" opening counts too, so
 * replies sent before headers still route back.
 */
export function quotedRoute<R extends { label: string; emoji: string | null }>(
  quotedBody: string | null,
  routes: ReadonlyArray<R>,
): R | null {
  const quoted = quotedBody?.trim();
  if (!quoted) {
    return null;
  }
  return (
    routes.find(
      (route) =>
        quoted.startsWith(projectHeader(route.label, route.emoji)) ||
        quoted.startsWith(`[${route.label}]`),
    ) ?? null
  );
}
