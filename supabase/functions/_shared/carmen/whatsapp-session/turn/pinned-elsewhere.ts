import type { CarmenHandleResult } from "../contracts.ts";
import type { CarmenTurn } from "./contracts.ts";

/**
 * 🔁 DUAL-CHANNEL GUARD: if the matched automation is pinned to a DIFFERENT integration
 * than the one currently invoking us (this happens when the operator's own Green API
 * instance receives the same conversation that Carmen's pinned Manus integration is
 * already handling — see foreignPhoneAllowed in findCarmenSessionAutomation), do NOT
 * create or update a parallel session here. The pinned-integration webhook owns this
 * conversation and will reply. Processing on both channels causes split histories,
 * duplicate replies, and silent drops via the mirror/echo guards.
 */
export function pinnedToOtherIntegration(
  turn: CarmenTurn,
): CarmenHandleResult | null {
  const { ctx, cfg, chatId } = turn;
  const { tenantId, integrationId, phoneNumber, isManualOutgoing, isIncoming } =
    ctx;
  const automationPinnedIntegrationId = cfg.carmen_integration_id || null;
  if (
    !automationPinnedIntegrationId ||
    !integrationId ||
    automationPinnedIntegrationId === integrationId
  ) {
    return null;
  }
  console.log("[CARMEN] Dropped: dual-channel duplicate, skipping", {
    tenantId,
    chatId,
    phoneNumber,
    callerIntegrationId: integrationId,
    pinnedIntegrationId: automationPinnedIntegrationId,
    isManualOutgoing,
    isIncoming,
  });
  return { handled: true, outcome: "active" };
}
