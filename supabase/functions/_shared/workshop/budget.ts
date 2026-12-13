/**
 * Paid workshop steps spend from one budget per project. The user approves the budget once by
 * tapping "מאשר תקציב <code>": their own message carries the code, so nothing Carmen read (a
 * website, a tool result) can approve a spend. Steps that fit in what is left run without
 * asking; a step that would go over stops and asks to raise the budget. A run David approved
 * in the approvals queue does not draw on the budget check. A quote is only an estimate: the
 * render worker's claim (claim_video_run, 20261105140000) hands out a paid job only while what the
 * project really spent and what is left of the production quote for the parts still in flight
 * (clips with lip sync, narration, music) fit the approved budget.
 */

import type { Budget, BudgetRequest, PaidTool, Quote } from "./budget-types.ts";

const KEY = "workshop_budget";

/** How long a budget request can be approved; after that the user sees it again. */
export const REQUEST_TTL_MS = 30 * 60 * 1000;

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/** A positive dollar amount rounded to cents; anything else is 0. */
export function money(value: unknown) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0
    ? Math.round(amount * 100) / 100
    : 0;
}

/** The price of one unit of a quoted step. */
export function unitPrice(quote: Quote) {
  return quote.count > 0 ? quote.usd / quote.count : quote.usd;
}

/** The four characters the user sends back to approve; derived from the token. */
export const approvalCode = (token: string) =>
  token
    .replace(/[^a-z0-9]/gi, "")
    .slice(-4)
    .toUpperCase();

/**
 * Whether the user's message is the approval tap: "מאשר תקציב $<amount> · <code>" (the button),
 * "מאשר תקציב <code>" or a typed "מאשרת", with the code as a whole word. A message that merely contains the code (a year, a price, a phone
 * number, a link) or says "לא מאשר" approves nothing. Several taps at once arrive one per line
 * as "question: answer" (src/lib/quickReplies.ts), so the phrase may follow a colon.
 */
export function approvesRequest(userText: unknown, code: string): boolean {
  const wanted = code.replace(/[^a-z0-9]/gi, "").toUpperCase();
  if (!wanted) {
    return false;
  }
  return new RegExp(
    `(?<!לא\\s*)(?:^|[^\\p{L}\\p{N}])מאשרת?\\s+תקציב\\s+(?:\\$[\\d.,]+\\s*·?\\s*)?${wanted}(?![\\p{L}\\p{N}])`,
    "u",
  ).test(String(userText ?? "").toUpperCase());
}

/**
 * The tap-to-answer marker Carmen puts under the budget (see src/lib/quickReplies.ts). The button
 * names the amount it approves: on Staging it showed only the code, beside a message about
 * raising the budget, and did not say what a tap would approve.
 */
export const budgetPrompt = (capUsd: number, code: string) =>
  `[[בחירה: לאשר תקציב של $${capUsd} לפרויקט? | מאשר תקציב $${capUsd} · ${code} | לא עכשיו]]`;

export function budgetOf(payload: Record<string, unknown>): Budget {
  const raw = asRecord(payload[KEY]);
  const request = asRecord(raw.request);
  return {
    cap_usd: money(raw.cap_usd),
    spent_usd: money(raw.spent_usd),
    unit_usd: asRecord(raw.unit_usd) as Budget["unit_usd"],
    ...(raw.quoted_usd
      ? { quoted_usd: asRecord(raw.quoted_usd) as Budget["quoted_usd"] }
      : {}),
    ...(raw.production_usd !== undefined
      ? { production_usd: money(raw.production_usd) }
      : {}),
    ...(raw.production_quoted_usd !== undefined
      ? { production_quoted_usd: money(raw.production_quoted_usd) }
      : {}),
    ...(typeof request.token === "string"
      ? { request: request as unknown as BudgetRequest }
      : {}),
  };
}

export const withBudget = (
  payload: Record<string, unknown>,
  budget: Budget,
) => ({
  ...payload,
  [KEY]: budget,
});

export const remainingUsd = (budget: Budget) =>
  Math.max(0, Math.round((budget.cap_usd - budget.spent_usd) * 100) / 100);

/**
 * The budget to ask for: what this step needs on top of what was spent, with room for a redo,
 * in whole dollars. A budget the user named wins when it covers the step.
 */
export function suggestCap(budget: Budget, quote: Quote, wantedUsd?: unknown) {
  const needed = budget.spent_usd + quote.usd;
  const wanted = money(wantedUsd);
  if (wanted >= needed) {
    return Math.ceil(wanted);
  }
  return Math.max(1, Math.ceil(needed * 1.25));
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
