/**
 * An org whose app chat is one chat, with its main agent: the internal brain's
 * agent_brain_routes row holds config.main_chat = true. The chat then lists
 * only that brain. The org's other brains stay active for the jobs that run on
 * them (meeting summaries, "קרסר …" on WhatsApp, the model fallback). Pure;
 * shared by the edge functions and the app.
 */
import { BRAIN } from "./brain-access.ts";

/** What these rules read of a brain route. */
type ChatRoute = { slug: string; config?: unknown };

/**
 * The brains the chat offers, out of the ones this user may use: the main
 * agent alone when the org set it, else all of them.
 */
export function chatRoutes<T extends ChatRoute>(routes: Array<T>): Array<T> {
  const main = routes.find(
    (route) => route.slug === BRAIN.internal && isMarkedMain(route.config),
  );
  return main ? [main] : routes;
}

/** Whether the chat is with the main agent alone: there is no brain to choose. */
export function isMainAgentChat(routes: ReadonlyArray<ChatRoute>): boolean {
  return routes.length === 1 && routes[0].slug === BRAIN.internal;
}

function isMarkedMain(config: unknown): boolean {
  return (config as { main_chat?: unknown } | null)?.main_chat === true;
}
