/**
 * Which engine the owner works on (carmen_project_routes.engine): "claude" keeps the Claude
 * projects; "cursor" or "grok" sends what would go to a project to that direct agent instead,
 * so work goes on when Claude is down or out of credit. "עבור לקורסר" / "עבור לקלוד" on the
 * owner's private chat switches all of the owner's chat routes in the org; "על מה אני עובד?"
 * tells the engine. The app's project settings switch the same column.
 */
import type { DbClient } from "../supabase-clients.ts";
import {
  sendWhatsAppDirect,
  type WhatsAppDirectOptions,
} from "../agent-channel/whatsapp-direct.ts";
import { loadRouteGrokDestination } from "./grok-destination.ts";
import {
  LABEL,
  type WhatsAppDirectProvider,
} from "../agent-channel/whatsapp-direct-logic.ts";
import { type InboundMessage, REACTION, settleReaction } from "./inbound.ts";
import type { ProjectRoute } from "./route.ts";

/** An engine a route can run on; the database's check holds the same three. */
export type RouteEngine = WhatsAppDirectProvider;

/** What the owner may name for each engine, in Hebrew or English. */
const ENGINE_NAMES: Record<RouteEngine, Array<string>> = {
  claude: ["קלוד", "claude"],
  cursor: ["קרסר", "קורסר", "cursor"],
  grok: ["גרוק", "grok"],
};

/** "עבור לקורסר", "תעבור ל-Claude", "switch to cursor"; nothing may follow but punctuation. */
const SWITCH =
  /^\s*(?:עבור|תעבור|עבר|switch)\s*(?:to\s+|ל-?\s*)?(\S+?)\s*[.!]*\s*$/iu;

/** "על מה אני עובד?", "איזה מנוע?", "engine?". */
const ASK = /^\s*(?:על\s+מה\s+אני\s+עובד|איזה\s+מנוע|engine)\s*[?？.!]*\s*$/iu;

/** What an owner's message asks about the engine, or null when it is not about it. Pure. */
export function parseEngineCommand(
  text: string,
): { kind: "switch"; engine: RouteEngine } | { kind: "ask" } | null {
  if (ASK.test(text)) {
    return { kind: "ask" };
  }
  const name = text.match(SWITCH)?.[1]?.toLowerCase();
  if (!name) {
    return null;
  }
  const engine = (Object.keys(ENGINE_NAMES) as Array<RouteEngine>).find(
    (candidate) => ENGINE_NAMES[candidate].includes(name),
  );
  return engine ? { kind: "switch", engine } : null;
}

/** The engine a route runs on; an unknown value is Claude. Pure. */
export function routeEngine(route: Pick<ProjectRoute, "engine">): RouteEngine {
  return isEngine(route.engine) ? route.engine : "claude";
}

/** Whether a stored value names an engine. */
function isEngine(value: string | null | undefined): value is RouteEngine {
  return typeof value === "string" && Object.hasOwn(ENGINE_NAMES, value);
}

/** The line that tells the owner what they work on, after a switch or when asked. Pure. */
export function engineLine(engine: RouteEngine, switched: boolean): string {
  const opening = switched ? "✅ עברנו" : "ℹ️ אתה עובד";
  if (engine === "claude") {
    return `${opening} על Claude: ההודעות הולכות לפרויקטים כרגיל.`;
  }
  const label = LABEL[engine];
  return `${opening} על ${label}: מה שהיה הולך לפרויקט נשלח ל-${label}, והתשובה חוזרת לכאן. "עבור לקלוד" מחזיר.`;
}

/** What private.ts does with a message the engine took: ✅ on it, and this line to the chat. */
type EngineRouting = { handled: true; provider: string; ack: string };

/**
 * Answers an engine command from a phone the routes list: ✅ on the message and the answer for
 * the chat. Null when the message is not an engine command.
 */
export async function engineCommand(
  sb: DbClient,
  message: EngineMessage & { messageText: string },
  routes: ReadonlyArray<ProjectRoute>,
  inbound: InboundMessage | null,
): Promise<EngineRouting | null> {
  const command = parseEngineCommand(message.messageText);
  if (!command) {
    return null;
  }
  const ack = await answerEngineCommand(sb, message.tenantId, routes, command);
  await settleReaction(inbound, REACTION.done);
  return { handled: true, provider: "engine", ack };
}

/** Switches every chat route of the routes' owners in the org, or reads the engine. */
async function answerEngineCommand(
  sb: DbClient,
  tenantId: string,
  routes: ReadonlyArray<ProjectRoute>,
  command: NonNullable<ReturnType<typeof parseEngineCommand>>,
): Promise<string> {
  if (command.kind === "ask") {
    const engines = new Set(routes.map(routeEngine));
    const engine = engines.size === 1 ? [...engines][0] : "claude";
    return engineLine(engine, false);
  }
  const owners = [...new Set(routes.map((route) => route.owner_user_id))];
  const { error } = await sb
    .from("carmen_project_routes")
    .update({ engine: command.engine })
    .eq("tenant_id", tenantId)
    .eq("purpose", "chat")
    .in("owner_user_id", owners);
  if (error) {
    console.error(`[project-routes] engine not switched: ${error.message}`);
    return `❌ לא הצלחתי להחליף ל-${LABEL[command.engine]}: ${error.message}`;
  }
  return engineLine(command.engine, true);
}

/** The private message, as the route has it. */
type EngineMessage = {
  tenantId: string;
  integrationId: string;
  connectionUserId: string | null;
  senderPhone: string;
};

/**
 * Sends a project's text message to the route's engine when it is not Claude: ✅ on the message
 * and the agent's ack for the chat. Null when the route runs on Claude, the message has a
 * picture (the direct agents take text only) or the engine could not take it: the project then
 * gets it as usual.
 */
export async function sendToEngine(
  sb: DbClient,
  message: EngineMessage & { picture?: unknown },
  target: { route: ProjectRoute; content: string },
  inbound: InboundMessage | null,
): Promise<EngineRouting | null> {
  const ack = message.picture
    ? null
    : await engineAck(sb, message, target.route, target.content);
  if (!ack) {
    return null;
  }
  await settleReaction(inbound, REACTION.done);
  return { handled: true, provider: routeEngine(target.route), ack };
}

/** Launches the route's engine with the message; the chat's ack, or null when it did not run. */
async function engineAck(
  sb: DbClient,
  message: EngineMessage,
  route: ProjectRoute,
  content: string,
): Promise<string | null> {
  const engine = routeEngine(route);
  if (engine === "claude" || !content) {
    return null;
  }
  const options: WhatsAppDirectOptions = {};
  if (engine === "grok") {
    const destination = await loadRouteGrokDestination(sb, route);
    if (destination) {
      options.grokDestination = destination;
    }
  }
  try {
    const routed = await sendWhatsAppDirect(
      { ...message, messageText: content },
      { provider: engine, content },
      options,
    );
    if (!routed.handled || !routed.accepted) {
      console.warn(
        `[project-routes] ${LABEL[engine]} did not take ${route.label}'s message; sent to the project`,
      );
      return null;
    }
    return `${route.label} → ${routed.ack}`;
  } catch (error) {
    console.error(
      `[project-routes] ${LABEL[engine]} failed for ${route.label}:`,
      error instanceof Error ? error.message : String(error),
    );
    return null;
  }
}
