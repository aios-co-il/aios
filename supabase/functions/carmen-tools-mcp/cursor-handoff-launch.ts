import {
  buildHandoffPrompt,
  defaultAgentName,
  readOptionalString,
  readReplySession,
  readRequiredString,
} from "./cursor-handoff-args.ts";
import type { CursorHandoffDeps } from "./cursor-handoff-types.ts";

const MAX_LAUNCHES_PER_HOUR = 30;
const HOUR_MS = 60 * 60_000;

/** Launches a Cursor Cloud Agent and records the handoff row for the caller's tenant. */
export async function handleCursorLaunch(
  args: Record<string, unknown>,
  tenantId: string,
  deps: CursorHandoffDeps,
  apiKey: string,
): Promise<Record<string, unknown>> {
  const task = readRequiredString(args.task, "task", 20_000);
  const replySession = readReplySession(args.reply_session);
  const startingRef = readOptionalString(args.starting_ref, 120) || "develop";
  const agentName =
    readOptionalString(args.name, 100) || defaultAgentName(task);

  const route = await deps.store.findActiveRoute(tenantId, replySession);
  if (!route) {
    throw new Error(
      `reply_session ${replySession} is not an active chat route for this tenant`,
    );
  }

  const sinceIso = new Date(deps.now() - HOUR_MS).toISOString();
  const recentCount = await deps.store.countRecentLaunches(tenantId, sinceIso);
  if (recentCount >= MAX_LAUNCHES_PER_HOUR) {
    throw new Error(
      `Rate limit reached: max ${MAX_LAUNCHES_PER_HOUR} Cursor launches per hour per tenant`,
    );
  }

  const handoffId = deps.newId();
  const created = await deps.launchAgent({
    apiKey,
    promptText: buildHandoffPrompt(task, handoffId),
    name: agentName,
    startingRef,
  });

  await deps.store.insertHandoff({
    id: handoffId,
    tenantId,
    routeId: route.routeId,
    conversationId: route.conversationId,
    replySession,
    cursorAgentId: created.id,
    agentName,
    task,
  });

  return {
    handoff_id: handoffId,
    cursor_agent_id: created.id,
    url: created.url,
    name: agentName,
    starting_ref: startingRef,
    reply_session: replySession,
    route: route.label,
    status: "sent",
  };
}
