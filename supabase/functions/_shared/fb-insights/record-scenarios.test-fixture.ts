import {
  DESTINATIONS,
  ECOMMERCE_EVENTS,
  OBJECTIVES,
  OPTIMIZATION_GOALS,
  ACTION_TYPES,
  insightRow,
  picker,
  seededRandom,
} from "./record-actions.test-fixture.ts";

/**
 * Seeded inputs for the fbInsights characterization test: one random
 * insights row with the campaign maps buildInsightRecord reads beside it.
 */

/** One insights row and the maps around it. */
export function recordScenario(seed: number) {
  const random = seededRandom(seed);
  const { pick, chance } = picker(random);
  const campaignId = `c${Math.floor(random() * 3)}`;
  const insight = insightRow(random, campaignId);
  const adsetId = insight.adset_id;
  const objective = pick(OBJECTIVES);
  const statuses = chance(0.9)
    ? {
        [campaignId]: {
          id: campaignId,
          name: "c",
          effective_status: pick(["ACTIVE", "PAUSED"]),
          configured_status: "ACTIVE",
          objective: chance(0.9) ? objective : null,
          updated_time: chance(0.5) ? "2026-11-0" + (seed % 9) : null,
        },
      }
    : {};
  const resultTypes = () =>
    chance(0.7)
      ? [pick(ACTION_TYPES)]
      : ["custom_conversion_rule:" + pick(["/thanks", "/done"])];
  const byCampaign = chance(0.4) ? { [campaignId]: resultTypes() } : {};
  const byAdset = adsetId && chance(0.3) ? { [adsetId]: resultTypes() } : {};
  const goals = chance(0.7) ? { [campaignId]: pick(OPTIMIZATION_GOALS) } : {};
  const adsets = Array.from({ length: Math.floor(random() * 3) }, () => ({
    id: adsetId || "as9",
    campaign_id: campaignId,
    optimization_goal: pick(OPTIMIZATION_GOALS),
    promoted_object: {
      custom_event_type: pick(ECOMMERCE_EVENTS),
      custom_conversion_id: chance(0.1) ? "111" : undefined,
      custom_event_str: chance(0.1) ? "X" : undefined,
    },
  }));
  const destinations = {
    byCampaign: chance(0.5) ? { [campaignId]: pick(DESTINATIONS) } : {},
    byAdset: adsetId && chance(0.4) ? { [adsetId]: pick(DESTINATIONS) } : {},
  };
  const customConversions = chance(0.5)
    ? {
        leadIds: new Set(chance(0.5) ? ["111"] : []),
        rules: new Map([["/thanks", chance(0.5) ? ["111"] : ["222"]]]),
      }
    : null;
  return {
    insight,
    statuses,
    byCampaign,
    byAdset,
    goals,
    adsets,
    destinations,
    customConversions,
  };
}
