import type { GraphInsight } from "../types.ts";
import {
  type AccountCustomConversions,
  isConfirmedResult,
} from "../customConversionLeads.ts";
import { expandRuleResultTypes } from "../customConversionRules.ts";
import { countCallLeads, isKnownCallActionType } from "../lead-action-types.ts";
import type { InsightActions } from "./action-counts.ts";
import type { LeadSignals } from "./lead-signals.ts";

/** The ad set and campaign result types the lead count may lock in on. */
export type ConfiguredResultTypes = {
  byCampaign: Record<string, Array<string>>;
  byAdset: Record<string, Array<string>>;
};

/** The row's leads as Ads Manager's "Results" counts them; logs a paid zero. */
export function countInsightLeads(
  insight: GraphInsight,
  actions: InsightActions,
  signals: LeadSignals,
  configured: ConfiguredResultTypes,
  customConversions: AccountCustomConversions | null,
): number {
  const {
    authoritative,
    resultTypes,
    leads: configuredLeads,
  } = configuredResultLeads(insight, actions, configured, customConversions);
  let leads = authoritative
    ? configuredLeads
    : heuristicLeads(actions, signals);

  // Phone calls are a lead. On a call-optimized campaign they ARE the Result
  // (Ads Manager "Calls" / "Per call placed") — a stray form or aggregate `lead`
  // must not replace them. Elsewhere, add placed calls on top of form/pixel
  // leads. Confirm-clicks are only a fallback when nothing else counted.
  const _callActionCounted =
    authoritative &&
    (resultTypes || []).some((type) => isKnownCallActionType(type));
  const _callLeadsValue = countCallLeads(actions.sumByTypes, {
    includeClickFallbacks: signals.callOptimized || leads === 0,
  });
  if (!_callActionCounted && _callLeadsValue > 0) {
    if (signals.callOptimized || leads === 0) {
      leads = _callLeadsValue;
    } else {
      leads += _callLeadsValue;
    }
  }
  // Aggregate `lead` does not include calls. Use it only when no lead signal fired.
  // Not for sales, traffic and awareness: the aggregate can carry the
  // thank-you-page conversions those campaigns leave out.
  if (!authoritative && !signals.detailsAndMessagesOnly && leads === 0) {
    leads = signals.aggregateLead;
  }

  logZeroLeads(insight, leads, signals, actions);
  return leads;
}

/**
 * AUTHORITATIVE PATH: when we know the exact event this campaign is optimized
 * for (from the ad set's promoted_object), count only that event — this is
 * what Facebook shows in the "Results" column. Avoids inflating by counting
 * the broad fb_pixel_lead, or by summing several custom events.
 * Only lock in authoritative when it actually finds leads > 0. If the resolved
 * event type gives 0 (e.g. an LP campaign whose ad set was classified as a form
 * campaign, or a custom event name that doesn't match the reported action type),
 * fall through to the heuristics so pixel/website leads are still captured.
 * A custom conversion the account defines, or the URL-rule conversion a
 * lead ad set optimizes for, is exactly what Ads Manager counts: its zero is
 * a real zero. Falling through would count the pixel Lead event, which some
 * sites fire on every page view.
 */
function configuredResultLeads(
  insight: GraphInsight,
  { actionTypeSet, sumByTypes }: InsightActions,
  configured: ConfiguredResultTypes,
  customConversions: AccountCustomConversions | null,
) {
  const _configured =
    (insight.adset_id && configured.byAdset[String(insight.adset_id)]) ||
    configured.byCampaign[String(insight.campaign_id || "")];
  const resultTypes = expandRuleResultTypes(
    _configured,
    Array.from(actionTypeSet),
    customConversions?.rules ?? null,
  );
  if (resultTypes) {
    const _authLeads = Math.max(0, ...resultTypes.map((t) => sumByTypes([t])));
    if (_authLeads > 0 || isConfirmedResult(_configured, customConversions)) {
      return { authoritative: true, resultTypes, leads: _authLeads };
    }
  }
  return { authoritative: false, resultTypes, leads: 0 };
}

/** Leads by the campaign's objective when no configured result counted. */
function heuristicLeads(
  { sumByTypes }: InsightActions,
  signals: LeadSignals,
): number {
  if (signals.isMessagingObjective) {
    return signals.messagingLeads > 0
      ? signals.messagingLeads
      : signals.websiteLeads;
  }
  if (signals.isLeadFormObjective) {
    // Prefer real form submissions; if the "Leads" campaign actually drives to a
    // website (pixel), use the pixel value instead of reporting 0.
    return signals.formLeads > 0 ? signals.formLeads : signals.websiteLeads;
  }
  if (signals.detailsAndMessagesOnly) {
    // Leads beside purchases or traffic: details left or messages (David,
    // 2026-11-09/10). Registration and other intent events fire on the
    // purchase page, so they are not leads here.
    // A first reply can be the only messaging event Meta reports.
    const messages = Math.max(
      signals.messagingLeads,
      sumByTypes(["onsite_conversion.messaging_first_reply"]),
      sumByTypes(["messaging_first_reply"]),
    );
    return Math.max(signals.formLeads, signals.pixelLeads) + messages;
  }
  // Conversions / Sales / Traffic with pixel — website leads.
  return signals.websiteLeads > 0 ? signals.websiteLeads : signals.formLeads;
}

/** Log a row that spent money and counted no lead, for later diagnosis. */
function logZeroLeads(
  insight: GraphInsight,
  leads: number,
  signals: LeadSignals,
  { actionTypeSet }: InsightActions,
): void {
  const _spendForLog = parseFloat(insight.spend ?? "") || 0;
  if (leads === 0 && _spendForLog > 0) {
    console.log("[fbInsights] ZERO leads despite spend", {
      campaign: insight.campaign_name,
      campaign_id: insight.campaign_id,
      date: insight.date_start,
      spend: _spendForLog,
      objective: signals.objectiveForLeads,
      action_types: Array.from(actionTypeSet),
    });
  }
}
