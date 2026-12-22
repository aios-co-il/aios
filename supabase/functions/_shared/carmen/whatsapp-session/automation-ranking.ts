import {
  TENANT_LEADS_SCOPE,
  type CarmenAutomationConfig,
} from "../../carmen-config.ts";
import {
  keywordInPrefix,
  resolveTriggerKeywords,
  type PersonaTrigger,
} from "./trigger-keywords.ts";
import { scopeScore } from "./scope-score.ts";

export type CarmenTriggerStep = {
  automation_id: string;
  configuration: CarmenAutomationConfig;
};

/** What the webhook knows about the turn an automation must fit. */
export type CarmenAutomationTurn = {
  isGroup?: boolean;
  chatId?: string | null;
  phoneNumber?: string | null;
  messageText?: string | null;
  /** Secondary connections: only automations pinned to THIS integration. */
  pinnedOnly?: boolean;
  /** Picked characters' call words, which rank Carmen's automations too. */
  personaTrigger?: PersonaTrigger;
};

/** The turn facts every step is scored against, read once per lookup. */
export type TurnFacts = {
  isGroup: boolean;
  chatId: string;
  chatIdBare: string;
  phoneDigits: string;
  msgPrefix: string;
  personaTrigger?: PersonaTrigger;
};

/** Steps that may serve this turn, best first. */
export function rankCarmenTriggerSteps(
  flowSteps: Array<CarmenTriggerStep>,
  integrationId: string | null | undefined,
  ctx: CarmenAutomationTurn | undefined,
): Array<CarmenTriggerStep> {
  const ranked = candidateSteps(flowSteps, integrationId, ctx);
  const facts = turnFacts(ctx);
  ranked.sort((a, b) => scoreStep(b, facts) - scoreStep(a, facts));
  return ranked;
}

/**
 * Split into pinned-match vs unpinned. Foreign-pinned automations are normally
 * dropped, BUT a `specific_phone` automation is allowed to fire on any inbound
 * channel when the sender appears in its `carmen_allowed_phones` list — this
 * lets allowed phones trigger Carmen via Green API even when the automation is
 * pinned to a Manus integration. A sales agent's automation (tenant_leads) is
 * always dropped: only the lead agent answers it, never Carmen with her tools.
 */
function candidateSteps(
  flowSteps: Array<CarmenTriggerStep>,
  integrationId: string | null | undefined,
  ctx: CarmenAutomationTurn | undefined,
): Array<CarmenTriggerStep> {
  const ctxIsGroup = !!ctx?.isGroup;
  const ctxPhoneDigits = (ctx?.phoneNumber || "").replace(/\D/g, "");
  const pinnedMatches: Array<CarmenTriggerStep> = [];
  const unpinned: Array<CarmenTriggerStep> = [];
  const foreignPhoneAllowed: Array<CarmenTriggerStep> = [];
  for (const s of flowSteps) {
    if (s.configuration?.carmen_scope_mode === TENANT_LEADS_SCOPE) {
      continue;
    }
    const pinned = s.configuration?.carmen_integration_id;
    if (!pinned) {
      unpinned.push(s);
    } else if (integrationId && pinned === integrationId) {
      pinnedMatches.push(s);
    } else if (
      !ctxIsGroup &&
      ctxPhoneDigits &&
      s.configuration?.carmen_scope_mode === "specific_phone" &&
      allowsForeignPhone(s.configuration, ctxPhoneDigits)
    ) {
      foreignPhoneAllowed.push(s);
    }
  }
  return ctx?.pinnedOnly
    ? [...pinnedMatches]
    : [...pinnedMatches, ...unpinned, ...foreignPhoneAllowed];
}

/** Whether a foreign-pinned step lists the sender among its allowed phones. */
function allowsForeignPhone(
  cfg: CarmenAutomationConfig,
  ctxPhoneDigits: string,
): boolean {
  const allowed: Array<string> = Array.isArray(cfg?.carmen_allowed_phones)
    ? cfg.carmen_allowed_phones
        .map((p) => String(p).replace(/\D/g, ""))
        .filter(Boolean)
    : [];
  return allowed.some(
    (p) =>
      p === ctxPhoneDigits ||
      ctxPhoneDigits.endsWith(p) ||
      p.endsWith(ctxPhoneDigits),
  );
}

/**
 * Keyword-aware preference: when several automations match the same channel/phone
 * (e.g. a "כרמן" line and a "קלוד" line both scoped to David's phone), prefer the
 * one whose configured trigger keyword is actually present as a DIRECT ADDRESS.
 * Only the first 80 characters (after the 🎤 voice marker) count — a keyword that
 * appears only mid-message or at the end is an incidental mention, not an invocation.
 * Backward compatible: if messageText isn't supplied, no bonus is applied.
 */
function turnFacts(ctx: CarmenAutomationTurn | undefined): TurnFacts {
  const chatId = ctx?.chatId || "";
  const msgLower = String(ctx?.messageText || "").toLowerCase();
  return {
    isGroup: !!ctx?.isGroup,
    chatId,
    chatIdBare: chatId ? chatId.split("@")[0] : "",
    phoneDigits: (ctx?.phoneNumber || "").replace(/\D/g, ""),
    msgPrefix: msgLower
      .replace(/^\s*🎤\s*/, "")
      .trim()
      .slice(0, 80),
    personaTrigger: ctx?.personaTrigger,
  };
}

/** Whether the step's own trigger keyword opens the message. */
function stepKeywordHit(
  cfg: CarmenAutomationConfig,
  facts: TurnFacts,
): boolean {
  if (!facts.msgPrefix) {
    return false;
  }
  const kws = resolveTriggerKeywords(cfg, facts.personaTrigger);
  if (
    kws.some((k) => keywordInPrefix(facts.msgPrefix, k, facts.personaTrigger))
  ) {
    return true;
  }
  // The generic Carmen-name variants only count for default/Carmen automations.
  const hasCarmenDefault = kws.some((k) => /[כק]א?רמן/.test(k));
  return hasCarmenDefault && /[כק]א?רמן/.test(facts.msgPrefix);
}

/**
 * Channel-aware ranking: when multiple Carmen automations are pinned to the same
 * integration, prefer the one whose scope actually matches the current message
 * (e.g. groups → specific_group automation; 1:1 → specific_phone automation).
 * Without this, the first automation in arbitrary order can block the channel
 * even though a sibling automation explicitly enables it.
 */
function scoreStep(s: CarmenTriggerStep, facts: TurnFacts): number {
  const cfg = s?.configuration || {};
  const kwBonus = stepKeywordHit(cfg, facts) ? 1000 : 0;
  return scopeScore(cfg, facts) + kwBonus;
}
