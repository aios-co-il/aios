// The seeded services for characterization-world.test-fixture.ts: the org's
// Facebook connections, and the Graph API's campaigns, ad sets and insights
// per level, with paging and errors.
/* eslint-disable @typescript-eslint/no-explicit-any */

/** What the Graph API answers in one world. */
export type GraphWorld = {
  campaigns: unknown;
  adsets: Array<any>;
  /** Insight rows per level; a level named in `failLevels` answers an error. */
  insights: Record<string, Array<any>>;
  failLevels: Array<string>;
  /** Split the answers into two pages. */
  paged: boolean;
};

const CAMPAIGNS = ["c1", "c2", "c3"];

/** The Graph answers for one seed. */
export function graphWorld(
  r: () => number,
  pick: <T>(l: Array<T>) => T,
): GraphWorld {
  const campaigns = CAMPAIGNS.map((id) => ({
    id,
    name: `Campaign ${id}`,
    effective_status: pick(["ACTIVE", "PAUSED"]),
    configured_status: "ACTIVE",
    objective: pick(["OUTCOME_SALES", "OUTCOME_LEADS", undefined]),
    updated_time: pick(["2026-12-01T10:00:00+0000", undefined]),
  }));
  const adsets = CAMPAIGNS.map((c, i) => ({
    id: `as${i}`,
    campaign_id: c,
    optimization_goal: pick([
      "OFFSITE_CONVERSIONS",
      "LEAD_GENERATION",
      "LINK_CLICKS",
    ]),
    destination_type: pick(["WEBSITE", "ON_AD", undefined]),
    promoted_object: pick([undefined, { custom_event_type: "PURCHASE" }]),
  }));
  const insights: Record<string, Array<any>> = {};
  for (const level of ["campaign", "adset", "ad"]) {
    insights[level] = Array.from({ length: Math.floor(r() * 6) }, (_, n) =>
      insightRow(r, pick, level, n),
    );
  }
  return {
    campaigns:
      r() < 0.9 ? { data: campaigns } : { error: { message: "token expired" } },
    adsets,
    insights,
    failLevels: ["campaign", "adset", "ad"].filter(() => r() < 0.06),
    paged: r() < 0.3,
  };
}

/** One insight row of `level`. */
function insightRow(
  r: () => number,
  pick: <T>(l: Array<T>) => T,
  level: string,
  n: number,
) {
  const campaign = pick(CAMPAIGNS);
  const row: any = {
    date_start: `2026-12-0${1 + Math.floor(r() * 8)}`,
    date_stop: "2026-12-09",
    campaign_id: campaign,
    campaign_name: `Campaign ${campaign}`,
    spend: String(Math.round(r() * 20000) / 100),
    impressions: String(Math.floor(r() * 5000)),
    clicks: String(Math.floor(r() * 200)),
    actions: [
      { action_type: "purchase", value: String(Math.floor(r() * 4)) },
      { action_type: "lead", value: String(Math.floor(r() * 3)) },
    ],
    action_values: [
      { action_type: "purchase", value: String(Math.round(r() * 90000) / 100) },
    ],
  };
  if (level !== "campaign") {
    row.adset_id = `as${CAMPAIGNS.indexOf(campaign)}`;
    row.adset_name = `Adset ${row.adset_id}`;
  }
  if (level === "ad") {
    row.ad_id = `ad${n}`;
    row.ad_name = `Ad ${n}`;
  }
  return row;
}

/** The org's Facebook connections: own, shared and other tenants'. */
export function integrations(r: () => number) {
  const rows: Array<Record<string, unknown>> = [];
  if (r() < 0.6) {
    rows.push({
      id: "i1",
      tenant_id: "org1",
      integration_type: "facebook",
      is_active: true,
      connection_visibility: "org",
      api_key: "tok-org1",
      shared_from_integration_id: null,
    });
  }
  if (r() < 0.4) {
    rows.push({
      id: "i2",
      tenant_id: "org2",
      integration_type: "facebook",
      is_active: true,
      connection_visibility: "org",
      api_key: "tok-org2",
      shared_from_integration_id: null,
    });
  }
  if (r() < 0.3) {
    rows.push({
      id: "i3",
      tenant_id: "org1",
      integration_type: "facebook_lead_ads",
      is_active: true,
      connection_visibility: "shared",
      api_key: null,
      shared_from_integration_id: "i2",
    });
  }
  return rows;
}
