import { mergeCarmenScopeConfig } from "../../../carmen-access-policy.ts";
import { isValidCarmenScopeMode } from "../../../carmen-config.ts";
import { buildCarmenAutomationContext } from "../../../carmen-connection-role.ts";
import { groupScopeGate } from "../../group-scope.ts";
import { loadCarmenAccessContext } from "../access-context.ts";
import { CARMEN_SESSION_IDLE_MINUTES_DEFAULT } from "../active-session.ts";
import { findCarmenAgent } from "../find-carmen-agent.ts";
import type { CarmenTurn, ScopedTurn, TurnStop } from "./contracts.ts";

/** Merge the automation's scope with the agent's access policy; refuse an invalid one. */
export async function scopeTurn(
  turn: CarmenTurn,
): Promise<TurnStop | ScopedTurn> {
  const { ctx, supabase, cfg, automation } = turn;
  const { tenantId, integrationId, isGroup, sourceChannel } = ctx;

  // Per-automation instructions for this conversation.
  const automationCtx = buildCarmenAutomationContext(automation?.id, cfg);
  const idleMinutes =
    Number(cfg.session_timeout_minutes) > 0
      ? Number(cfg.session_timeout_minutes)
      : CARMEN_SESSION_IDLE_MINUTES_DEFAULT;

  let previewAgentId: string | null = (cfg.agent_id ?? null) || null;
  if (!previewAgentId) {
    const carmenAgentRow = await findCarmenAgent(supabase, tenantId);
    previewAgentId = carmenAgentRow?.id || null;
  }
  const accessContext = await loadCarmenAccessContext(
    supabase,
    tenantId,
    previewAgentId,
  );
  const mergedScope = mergeCarmenScopeConfig(
    cfg,
    accessContext.policy,
    accessContext.groupChatIds,
    { isGroup },
  );

  if (!isValidCarmenScopeMode(mergedScope.scopeMode)) {
    console.warn("[carmen] invalid effective scope", {
      tenantId,
      integrationId,
      automationId: automation.id,
      scopeMode: mergedScope.scopeMode,
    });
    return { stop: { handled: false, reason: "invalid_scope_mode" } };
  }

  const groupScope = isGroup
    ? groupScopeGate(mergedScope, cfg, sourceChannel)
    : null;
  return { ...turn, automationCtx, idleMinutes, mergedScope, groupScope };
}
