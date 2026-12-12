// Seeded props for PulseClientRawCard.test.tsx: a client card with campaigns
// of every goal, platform, delivery status and missing value.
import type { PulseCampaignGoalRow } from "@/lib/pulseCampaignGoals";
import type { PulsePeriod, PulseSnapshotRow } from "@/lib/pulseDashboard";

type Rand = () => number;

/** Seeded random numbers (mulberry32), so each seed builds the same card. */
function seeded(seed: number): Rand {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One item of the list, chosen by the seed. */
function pick<T>(rand: Rand, items: ReadonlyArray<T>): T {
  return items[Math.floor(rand() * items.length)];
}

const GOALS = ["leads", "engagement", "ecommerce", "unknown"] as const;
const DATES = [null, undefined, "2026-12-01", "2026-11-20T08:15:00Z"];
const NUMBERS = [null, undefined, 0, 12.4, 1999.5, 40000];

/** One campaign row of the goal. */
function campaign(rand: Rand, goal: string, i: number): PulseCampaignGoalRow {
  return {
    campaign_key: `k${i}`,
    campaign_name: pick(rand, ["אלפא", "Beta", "גמא קמפיין ארוך מאוד", "zeta"]),
    platform: pick(rand, ["meta", "google"]),
    goal,
    delivery_status: pick(rand, [
      "active",
      "paused",
      "removed",
      "ended",
      "other",
      "unknown",
      undefined,
    ]),
    outcome_kind: pick(rand, [
      null,
      "video_views",
      "conversations",
      "link_clicks",
      "weird",
    ]),
    spend_7d: pick(rand, NUMBERS),
    outcomes_7d: pick(rand, NUMBERS),
    revenue_7d: pick(rand, NUMBERS),
    efficiency_7d: pick(rand, NUMBERS),
    data_fresh_through: pick(rand, DATES),
    last_change_at: pick(rand, DATES),
  } as unknown as PulseCampaignGoalRow;
}

/** The pulse snapshot of the card, or null. */
function pulseOf(rand: Rand): PulseSnapshotRow | null {
  if (rand() < 0.25) {
    return null;
  }
  return {
    client_id: "client-1",
    last_client_call_at: pick(rand, [
      null,
      "2026-12-10T09:00:00Z",
      "2026-10-01T09:00:00Z",
    ]),
    last_client_call_by: pick(rand, [null, "דוד"]),
  } as unknown as PulseSnapshotRow;
}

/** The card's props for one seed, without the two callbacks. */
export function rawCardProps(seed: number) {
  const rand = seeded(seed * 2654435761);
  const campaignsByGoal: Record<string, Array<PulseCampaignGoalRow>> = {};
  let n = 0;
  for (const goal of GOALS) {
    if (rand() < 0.5) {
      const count = Math.floor(rand() * 4);
      campaignsByGoal[goal] = Array.from({ length: count }, () =>
        campaign(rand, goal, n++),
      );
    }
  }
  return {
    clientName: pick(rand, ["לקוח א", "Client B"]),
    campaignerName: pick(rand, ["רונית", "—"]),
    agencyName: pick(rand, ["DMM", "MarketingCaptain"]),
    period: pick(rand, [
      "last_7_days",
      "this_week",
      "last_week",
    ]) as PulsePeriod,
    pulse: pulseOf(rand),
    campaignsByGoal,
    lastCampaignTouchAt: pick(rand, DATES) ?? null,
  };
}
