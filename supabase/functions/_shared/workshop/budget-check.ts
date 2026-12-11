// Asking for a budget and checking a paid step against it (see budget.ts for the rules).
import {
  approvalCode,
  approvesRequest,
  budgetOf,
  remainingUsd,
  REQUEST_TTL_MS,
  unitPrice,
  withBudget,
} from "./budget.ts";
import type {
  BudgetCheck,
  BudgetContext,
  BudgetRefusal,
  BudgetRequest,
  PaidTool,
  Quote,
} from "./budget-types.ts";

/** Whether a budget request can still be approved. */
export function requestFresh(request: BudgetRequest, now = new Date()) {
  return now.getTime() - Date.parse(request.asked_at) <= REQUEST_TTL_MS;
}

/** Stores a budget request; any earlier request stops being valid. */
export function requestBudget(
  payload: Record<string, unknown>,
  capUsd: number,
  turnId: string | null,
  token: string,
  now = new Date(),
  tool?: PaidTool,
): { payload: Record<string, unknown>; request: BudgetRequest } {
  const request: BudgetRequest = {
    cap_usd: capUsd,
    token,
    code: approvalCode(token),
    turn_id: turnId,
    asked_at: now.toISOString(),
    ...(tool ? { tool } : {}),
  };
  return {
    payload: withBudget(payload, { ...budgetOf(payload), request }),
    request,
  };
}

/** Whether this step may run, and the payload to carry on with when it may. */
export function checkBudget(
  payload: Record<string, unknown>,
  quote: Quote,
  context: BudgetContext,
  now = new Date(),
): BudgetCheck {
  const budget = budgetOf(payload);
  const priced = {
    ...budget,
    unit_usd: { ...budget.unit_usd, [quote.tool]: unitPrice(quote) },
  };
  if (quote.usd <= 0 || context.approvedOutOfBand) {
    return { ok: true, payload: withBudget(payload, priced) };
  }
  if (remainingUsd(budget) + 0.005 >= quote.usd) {
    return { ok: true, payload: withBudget(payload, priced) };
  }
  const short: BudgetRefusal = budget.cap_usd > 0 ? "over_budget" : "no_budget";
  // The user's own message carrying the request's code is the approval. The token is not
  // required: Carmen cannot carry a tool result into the next turn, only the conversation.
  const request = budget.request;
  if (!request) {
    return { ok: false, reason: short };
  }
  if (!context.turnId) {
    return { ok: false, reason: "no_turn" };
  }
  if (request.turn_id === context.turnId) {
    return { ok: false, reason: "same_turn" };
  }
  if (!requestFresh(request, now)) {
    return { ok: false, reason: "expired" };
  }
  if (!approvesRequest(context.userText, request.code)) {
    return { ok: false, reason: "not_user" };
  }
  if (request.cap_usd - budget.spent_usd + 0.005 < quote.usd) {
    return { ok: false, reason: "over_budget" };
  }
  return {
    ok: true,
    payload: withBudget(payload, {
      ...priced,
      cap_usd: request.cap_usd,
      request: undefined,
    }),
  };
}
