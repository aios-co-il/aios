import {
  DESTINATIONS,
  OBJECTIVES,
  OPTIMIZATION_GOALS,
  ACTION_TYPES,
  insightRow,
  picker,
  seededRandom,
} from "./record-actions.test-fixture.ts";
import { INSTAGRAM_FOLLOWS_FIELD } from "./instagramFollows.ts";

/**
 * Seeded Graph accounts for the buildAllLevelInsightRecords part of the
 * fbInsights characterization test: a fetch stub plus the campaign maps.
 */

const CAMPAIGNS = ["c0", "c1", "c2"];
const LEVELS = ["campaign", "adset", "ad"] as const;

/** One account: its Graph answers and the maps the sync passes in. */
export function graphScenario(seed: number) {
  const random = seededRandom(seed);
  const { pick, chance } = picker(random);
  const failing = chance(0.25) ? pick(LEVELS) : null;
  const rows = Object.fromEntries(
    LEVELS.map((level) => [level, rowsOf(random, level)]),
  );
  const conversions = chance(0.2)
    ? { error: { message: "denied" } }
    : {
        data: [
          {
            id: "111",
            custom_event_type: pick(["LEAD", "PURCHASE", "OTHER"]),
            pixel_rule: '{"and":[{"url":{"i_contains":"/thanks"}}]}',
          },
        ],
      };
  const followsFail = chance(0.2);
  const urls: Array<string> = [];
  const fetchStub = (input: string | URL | Request) => {
    const url = String(input);
    urls.push(url);
    if (url.includes("/customconversions")) {
      return Promise.resolve(Response.json(conversions));
    }
    const level = url.match(/insights\?level=(campaign|adset|ad)&/)?.[1] ?? "";
    if (url.includes(INSTAGRAM_FOLLOWS_FIELD)) {
      return Promise.resolve(
        Response.json(
          followsFail ? { error: { message: "no" } } : { data: rows[level] },
        ),
      );
    }
    return Promise.resolve(
      Response.json(
        level === failing
          ? { error: { message: "level denied", code: 10 } }
          : { data: rows[level] ?? [] },
      ),
    );
  };
  return { fetchStub, urls, args: mapsOf(random) };
}

/** Rows of one level, shaped as that level's insights read returns them. */
function rowsOf(random: () => number, level: (typeof LEVELS)[number]) {
  const { pick } = picker(random);
  return Array.from({ length: Math.floor(random() * 4) }, () => {
    const row: Record<string, unknown> = insightRow(random, pick(CAMPAIGNS));
    if (level === "campaign") {
      delete row.adset_id;
      delete row.ad_id;
    } else {
      row.adset_id = row.adset_id ?? "as1";
      row.ad_id = level === "ad" ? (row.ad_id ?? "ad1") : undefined;
    }
    return row;
  });
}

/** The campaign maps the sync reads before fetching insights. */
function mapsOf(random: () => number) {
  const { pick, chance } = picker(random);
  const statuses = Object.fromEntries(
    CAMPAIGNS.map((id) => [
      id,
      {
        id,
        name: id,
        effective_status: "ACTIVE",
        configured_status: "ACTIVE",
        objective: pick(OBJECTIVES),
      },
    ]),
  );
  const someCampaigns = <T>(value: () => T) =>
    Object.fromEntries(
      CAMPAIGNS.filter(() => chance(0.4)).map((id) => [id, value()]),
    );
  const metric = {
    kind: "purchases",
    label: "רכישות",
    actionTypes: ["purchase"],
  };
  return {
    statuses,
    resultLeadTypes: {
      byCampaign: someCampaigns(() => [pick(ACTION_TYPES)]),
      byAdset: (chance(0.3) ? { as1: [pick(ACTION_TYPES)] } : {}) as Record<
        string,
        Array<string>
      >,
    },
    goals: someCampaigns(() => pick(OPTIMIZATION_GOALS)),
    resultMetrics: { byCampaign: someCampaigns(() => metric), byAdset: {} },
    destinations: {
      byCampaign: someCampaigns(() => pick(DESTINATIONS)),
      byAdset: {},
    },
  };
}
