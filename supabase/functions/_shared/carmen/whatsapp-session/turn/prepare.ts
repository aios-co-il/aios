import { secondaryCarmenGate } from "../../../carmen-connection-role.ts";
import type { DbClient } from "../../../supabase-clients.ts";
import { loadPersona } from "../../persona-runtime.ts";
import type { CarmenContext } from "../contracts.ts";
import { linePersonaSource } from "../line-persona.ts";
import { findCarmenSessionAutomation } from "../session-automation.ts";
import {
  loadPersonaTrigger,
  messageHasTrigger,
  resolveTriggerKeywords,
} from "../trigger-keywords.ts";
import type { CarmenTurn, TurnStop } from "./contracts.ts";
import { endStaleSessions } from "./stale-sessions.ts";

/** The line's character and the Carmen automation that may answer this turn. */
export async function prepareTurn(
  ctx: CarmenContext,
  chatId: string,
  startedAt: number,
): Promise<TurnStop | CarmenTurn> {
  const {
    tenantId,
    integrationId,
    connectionUserId,
    phoneNumber,
    messageText,
    isGroup,
    connectionRole,
  } = ctx;
  const supabase: DbClient = ctx.supabase;

  const normalizedMsg = (messageText || "").trim().toLowerCase();
  // A line named after a character answers as it; else a personal line as its owner's pick, the main line as the org's choice.
  const personaSource = await linePersonaSource(supabase, {
    tenantId,
    integrationId,
    role: connectionRole,
    ownerId: connectionUserId,
  });
  const linePersona = await loadPersona(supabase, tenantId, personaSource);
  const personaTrigger = await loadPersonaTrigger(
    supabase,
    tenantId,
    linePersona,
  );

  // Read configured timeout (defaults to 5 minutes). We need it both for find-active and start-session paths.
  // Look up the relevant automation up-front to get session_timeout_minutes & end_keyword.
  const automation = await findCarmenSessionAutomation(
    supabase,
    tenantId,
    integrationId,
    {
      isGroup,
      chatId,
      phoneNumber,
      messageText,
      pinnedOnly: connectionRole === "secondary",
      personaTrigger,
    },
  );
  if (!automation) {
    return { stop: await endStaleSessions(supabase, ctx, chatId) };
  }

  const turn: CarmenTurn = {
    ctx,
    supabase,
    chatId,
    startedAt,
    normalizedMsg,
    personaSource,
    linePersona,
    personaTrigger,
    automation,
    cfg: automation.configuration || {},
  };
  const roleStop = connectionRoleStop(turn);
  return roleStop ?? turn;
}

/** A line Carmen does not answer on, or a secondary line's turn its gate refuses. */
function connectionRoleStop(turn: CarmenTurn): TurnStop | null {
  const { ctx, cfg, normalizedMsg, personaTrigger } = turn;
  if (ctx.connectionRole === "none") {
    return { stop: { handled: false, reason: "connection_role_none" } };
  }
  if (ctx.connectionRole !== "secondary") {
    return null;
  }
  const gate = secondaryCarmenGate({
    isIncoming: ctx.isIncoming,
    isManualOutgoing: ctx.isManualOutgoing,
    isGroup: ctx.isGroup,
    hasTrigger: messageHasTrigger(
      normalizedMsg,
      resolveTriggerKeywords(cfg, personaTrigger),
      personaTrigger,
    ),
    pinnedIntegrationId: cfg.carmen_integration_id ?? null,
    integrationId: ctx.integrationId,
    scopeMode: cfg.carmen_scope_mode ?? null,
  });
  return gate.allow
    ? null
    : { stop: { handled: false, reason: `secondary_${gate.reason}` } };
}
