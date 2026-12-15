/**
 * Who a chat is talking to (aios#1624): once a message reaches a Claude project ("לילו …"), the
 * chat's next messages go on to that project without its name, so Carmen does not answer them.
 * Naming Carmen ("כרמן …", "מיני מי …") or another project moves the chat, and 30 quiet minutes
 * end it. carmen_project_focus holds the project per chat (service role only); no row is Carmen.
 * A message with no project left goes to the owner's default route, when one is set (aios#1736).
 * A failed read or write is logged and the message is routed as if the chat had no project.
 */
import type { DbClient } from "../supabase-clients.ts";
import { parseWhatsAppDirectCommand } from "../agent-channel/whatsapp-direct-logic.ts";
import { addressesCarmen, parseProjectTrigger } from "./match.ts";
import { quotedRoute } from "./prefix.ts";
import {
  type ChatFocus,
  endFocus,
  focusOn,
  readFocus,
  touchFocus,
} from "./focus-store.ts";
import type { ProjectRoute } from "./route.ts";

/** How long a chat stays with a project after its last message there. */
export const FOCUS_MINUTES = 30;

/**
 * Where a message goes: a project and what it gets, or null for Carmen. [byDefault] marks a
 * message only the default route took: Carmen answers it when that project cannot take it.
 */
export type ChatTarget = {
  route: ProjectRoute;
  content: string;
  byDefault?: boolean;
} | null;

/**
 * The route a message with no project goes to: the default route, unless the message names
 * Carmen or is empty. Pure.
 */
export function defaultTarget(
  message: string,
  routes: ReadonlyArray<ProjectRoute>,
  sendable: boolean,
): ChatTarget {
  // One owner holds one default; two defaults for the same sender belong to two owners, and
  // neither may take the other's message, so Carmen answers.
  const defaults = routes.filter((candidate) => candidate.is_default);
  const route = defaults.length === 1 ? defaults[0] : null;
  if (!route || !sendable || addressesCarmen(message)) {
    return null;
  }
  return { route, content: message.trim(), byDefault: true };
}

/**
 * The project a message without a project's name goes to: the chat's project, unless the
 * message names Carmen, the 30 minutes passed or the route is no longer the sender's. Pure.
 */
export function focusedRoute(
  message: string,
  routes: ReadonlyArray<ProjectRoute>,
  focus: ChatFocus | null,
  now: Date,
): ProjectRoute | null {
  if (!focus || addressesCarmen(message)) {
    return null;
  }
  const age = now.getTime() - new Date(focus.updated_at).getTime();
  if (!(age >= 0 && age <= FOCUS_MINUTES * 60_000)) {
    return null;
  }
  return routes.find((route) => route.id === focus.route_id) ?? null;
}

/**
 * Where the chat's message goes, and the chat's project after it: a project's name, or a reply
 * quoting its answer ([quotedBody]), moves the chat there; a message without one stays with the
 * chat's project; a message for Carmen ends it. [chatKey] null routes by name and quote only.
 * [allowEmpty] lets an empty message (a picture) follow a quote or the chat's project.
 * [useDefault] sends what is left to the default route; off where Carmen already got a
 * message the default project could not take.
 */
export async function chatTarget(
  sb: DbClient,
  args: {
    tenantId: string;
    chatKey: string | null;
    message: string;
    routes: ReadonlyArray<ProjectRoute>;
    quotedBody?: string | null;
    allowEmpty?: boolean;
    useDefault?: boolean;
  },
): Promise<ChatTarget> {
  const content = args.message.trim();
  const sendable = content !== "" || Boolean(args.allowEmpty);
  const quoted = quotedRoute(args.quotedBody ?? null, args.routes);
  const named =
    parseProjectTrigger(args.message, args.routes) ??
    (quoted && sendable && !addressesCarmen(args.message)
      ? { route: quoted, content }
      : null);
  /** What is left goes to the default route, when asked. */
  function fallback(): ChatTarget {
    return args.useDefault
      ? defaultTarget(args.message, args.routes, sendable)
      : null;
  }
  // "קלוד …" / "קרסר …" go to their direct channel; the chat keeps its project for later.
  if (!named && parseWhatsAppDirectCommand(args.message)) {
    return null;
  }
  if (!args.chatKey) {
    return named ?? fallback();
  }
  if (named) {
    await focusOn(sb, args.tenantId, args.chatKey, named.route.id);
    return named;
  }
  const focus = await readFocus(sb, args.tenantId, args.chatKey);
  const route = focusedRoute(args.message, args.routes, focus, new Date());
  if (route && sendable) {
    // An update, not an upsert: a message for Carmen that ended the focus meanwhile wins.
    await touchFocus(sb, args.tenantId, [args.chatKey], route.id);
    return { route, content };
  }
  if (focus) {
    await endFocus(sb, args.tenantId, args.chatKey);
  }
  return fallback();
}
