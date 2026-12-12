// Seeded worlds (rows, Graph answers, request) for the characterization test.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { seededRandom } from "../_shared/fb-insights/seeded-random.test-fixture.ts";

type Rand = () => number;

/** One item of the list, chosen by the seed. */
function pick<T>(rand: Rand, items: ReadonlyArray<T>): T {
  return items[Math.floor(rand() * items.length)];
}

const LEAD_TYPES = [
  "lead",
  "leadgen.other",
  "onsite_conversion.lead_grouped",
  "offsite_conversion.fb_pixel_lead",
  "x.lead",
  "link_click",
];

/** Meta's actions list; costs sit on the anomaly thresholds (16/10, 21/10). */
function actions(rand: Rand, costs = false) {
  const length = costs ? 1 + Math.floor(rand() * 3) : Math.floor(rand() * 4);
  return Array.from({ length }, () => ({
    action_type: pick(rand, LEAD_TYPES),
    value: costs
      ? pick(rand, ["10", "16", "21"])
      : String(Math.floor(rand() * 20)),
  }));
}

/** One insights row, or null when Meta has none for the period. */
function insights(rand: Rand) {
  if (rand() < 0.15) {
    return null;
  }
  return {
    spend: String((rand() * 900).toFixed(2)),
    impressions: String(Math.floor(rand() * 9e4)),
    clicks: String(Math.floor(rand() * 900)),
    ctr: String((rand() * 4).toFixed(3)),
    frequency: String((1 + rand() * 4).toFixed(2)),
    actions: actions(rand),
    cost_per_action_type: rand() < 0.6 ? actions(rand, true) : undefined,
  };
}

/** The Graph answers for one campaign. */
function graph(rand: Rand) {
  const ads = Array.from({ length: Math.floor(rand() * 6) }, (_, i) => ({
    id: `ad${i}`,
    name: `Ad ${i}`,
    status: pick(rand, ["ACTIVE", "PAUSED"]),
    effective_status: pick(rand, ["ACTIVE", "PAUSED", "DISAPPROVED"]),
  }));
  return {
    metaError: rand() < 0.08,
    meta: {
      id: "c1",
      name: "Campaign",
      status: "ACTIVE",
      effective_status: pick(rand, [
        "ACTIVE",
        "PAUSED",
        "WITH_ISSUES",
        undefined,
      ]),
      daily_budget: "5000",
      objective: "OUTCOME_LEADS",
      issues_info: rand() < 0.2 ? [{ error_summary: "issue" }] : undefined,
    },
    today: insights(rand),
    last_7d: insights(rand),
    last_30d: insights(rand),
    ads,
    adInsights: ads
      .filter(() => rand() < 0.7)
      .map((ad) => ({
        ad_id: ad.id,
        ad_name: ad.name,
        spend: String((rand() * 300).toFixed(2)),
        impressions: String(Math.floor(rand() * 9000)),
        clicks: String(Math.floor(rand() * 90)),
        actions: actions(rand),
      })),
    adsBroken: rand() < 0.08,
  };
}

/** Everything one seed's request meets. */
export function analyzeWorld(seed: number) {
  const rand = seededRandom(seed * 2654435761);
  const integrations: Array<Record<string, any>> = [];
  for (const tenant of ["t1", "t2"]) {
    const kind = pick(rand, ["own", "shared", "shared-empty", "none", "off"]);
    if (kind === "none") {
      continue;
    }
    integrations.push({
      id: `int-${tenant}`,
      tenant_id: tenant,
      integration_type: pick(rand, ["facebook", "facebook_lead_ads"]),
      is_active: kind !== "off",
      api_key: kind === "own" ? `tok-${tenant}` : null,
      shared_from_integration_id: kind.startsWith("shared") ? "int-src" : null,
    });
  }
  integrations.push({
    id: "int-src",
    tenant_id: "t9",
    integration_type: "facebook",
    is_active: rand() < 0.8,
    api_key: rand() < 0.9 ? "tok-src" : null,
    shared_from_integration_id: null,
  });
  const body = pick(rand, [
    "bad-json",
    "{}",
    JSON.stringify({ tenant_id: "t1" }),
    JSON.stringify({ tenant_id: "t1", campaign_id: "c1" }),
    JSON.stringify({ tenant_id: "t1", client_id: "cl1", campaign_id: "c1" }),
    JSON.stringify({ tenant_id: "t1", client_id: "cl2", campaign_id: "c1" }),
    JSON.stringify({ tenant_id: "t2", client_id: "cl1", campaign_id: "c1" }),
  ]);
  return {
    method: rand() < 0.05 ? "OPTIONS" : "POST",
    body,
    tables: {
      clients: [
        { id: "cl1", tenant_id: "t2" },
        { id: "cl2", tenant_id: null },
      ],
      tenant_integrations: integrations,
    } as Record<string, Array<Record<string, any>>>,
    graph: graph(rand),
    restFails: rand() < 0.05,
  };
}

export type AnalyzeWorld = ReturnType<typeof analyzeWorld>;
