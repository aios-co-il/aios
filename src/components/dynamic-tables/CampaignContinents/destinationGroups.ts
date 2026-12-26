import type { FacebookCampaignRow } from "@/lib/adsMetrics";
import {
  REPORT_CAMPAIGN_GOALS,
  type ReportCampaignGoal,
} from "@/lib/campaignGoals";
import type { GoogleAdsCampaignSummaryRow } from "../GoogleAdsCampaignSection/types";
import { campaignDestinations } from "./campaignDestination";
import type { CombinedContinent } from "./combinedContinents";
import { sharedWordCount } from "./nameSimilarity";

/** One campaign of either platform, in its own account's currency. */
export type PlatformCampaign = {
  platform: "google" | "facebook";
  name: string;
  goal: ReportCampaignGoal;
  on: boolean;
  spend: number;
  impressions: number;
  clicks: number;
  /** Google's conversions, or Meta's leads and purchases. */
  results: number;
};

/** The campaigns of one destination, each Google one above its Meta match. */
export type DestinationGroup = {
  /** Null for the campaigns whose name says neither destination nor style. */
  title: string | null;
  campaigns: Array<PlatformCampaign>;
};

/** A continent's Google and Meta campaigns as rows of one table. */
export function platformCampaigns(
  { google, facebook }: CombinedContinent,
  facebookOnOf: (name: string) => boolean,
): Array<PlatformCampaign> {
  const metaRows = REPORT_CAMPAIGN_GOALS.flatMap((goal) =>
    (facebook?.campaigns[goal] ?? []).map((row) =>
      facebookCampaign(row, goal, facebookOnOf(row.name)),
    ),
  );
  return [...(google?.campaigns ?? []).map(googleCampaign), ...metaRows];
}

/**
 * The campaigns grouped by destination: first those both platforms advertise,
 * then the rest, and campaigns without a destination last. A campaign belongs
 * to the first destination its name mentions; "סמואה, ונואטו ופיג'י" and
 * "פיג'י, סמואה ונואטו" list the same ones, so they share a group.
 */
export function destinationGroups(
  campaigns: Array<PlatformCampaign>,
): Array<DestinationGroup> {
  const titleOf = groupTitles(campaigns.map(({ name }) => name));
  const byTitle = new Map<string | null, Array<PlatformCampaign>>();
  for (const campaign of campaigns) {
    const title = titleOf(campaign.name);
    byTitle.set(title, [...(byTitle.get(title) ?? []), campaign]);
  }
  return [...byTitle]
    .map(([title, rows]) => ({ title, campaigns: matchedOrder(rows) }))
    .sort(
      (a, b) =>
        Number(a.title === null) - Number(b.title === null) ||
        Number(onBothPlatforms(b)) - Number(onBothPlatforms(a)),
    );
}

/** Whether both platforms advertise the destination. */
function onBothPlatforms({ campaigns }: DestinationGroup): boolean {
  return new Set(campaigns.map(({ platform }) => platform)).size === 2;
}

/**
 * Each name's group title: its first destination, or the one already used by
 * a name that lists the same destinations in another order.
 */
function groupTitles(names: Array<string>): (name: string) => string | null {
  const joined = new Map<string, string>();

  /** The title a joined one now goes by. */
  function rootOf(title: string): string {
    const next = joined.get(title);
    return next === undefined ? title : rootOf(next);
  }

  const titleBySet = new Map<string, string>();
  for (const name of names) {
    const destinations = campaignDestinations(name);
    if (destinations.length === 0) {
      continue;
    }
    const key = [...destinations].sort().join("|");
    const root = rootOf(destinations[0]);
    const known = rootOf(titleBySet.get(key) ?? root);
    titleBySet.set(key, known);
    if (known !== root) {
      joined.set(root, known);
    }
  }
  return (name) => {
    const [first] = campaignDestinations(name);
    return first === undefined ? null : rootOf(first);
  };
}

/**
 * Each Google campaign followed by the Meta campaign whose name shares most
 * words with it ("קומבה מלה" under "קומבה מלה"), then those left unmatched.
 */
function matchedOrder(
  campaigns: Array<PlatformCampaign>,
): Array<PlatformCampaign> {
  const google = campaigns.filter(({ platform }) => platform === "google");
  const facebook = campaigns.filter(({ platform }) => platform === "facebook");
  const candidates = google
    .flatMap((ad) =>
      facebook.map((meta) => ({
        ad,
        meta,
        score: sharedWordCount(ad.name, meta.name),
      })),
    )
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score);
  const matchOf = new Map<PlatformCampaign, PlatformCampaign>();
  const taken = new Set<PlatformCampaign>();
  for (const { ad, meta } of candidates) {
    if (!matchOf.has(ad) && !taken.has(meta)) {
      matchOf.set(ad, meta);
      taken.add(meta);
    }
  }
  const pairs = google.flatMap((ad) => {
    const meta = matchOf.get(ad);
    return meta ? [ad, meta] : [];
  });
  return [
    ...pairs,
    ...google.filter((ad) => !matchOf.has(ad)),
    ...facebook.filter((meta) => !taken.has(meta)),
  ];
}

/** A Google Ads campaign's row. */
function googleCampaign(row: GoogleAdsCampaignSummaryRow): PlatformCampaign {
  return {
    platform: "google",
    name: row.name,
    goal: row.goal,
    on: !row.off,
    spend: row.spend,
    impressions: row.impressions,
    clicks: row.clicks,
    results: row.conversions,
  };
}

/** A Meta campaign's row. */
function facebookCampaign(
  row: FacebookCampaignRow,
  goal: ReportCampaignGoal,
  on: boolean,
): PlatformCampaign {
  return {
    platform: "facebook",
    name: row.name,
    goal,
    on,
    spend: row.spend,
    impressions: row.impressions,
    clicks: row.clicks,
    results: row.leads + row.purchases,
  };
}
