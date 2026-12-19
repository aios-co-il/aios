import { z } from "npm:zod@3.25.76";

const scalar = z.union([z.string(), z.number()]).nullish().catch(undefined);
const action = z.object({ action_type: scalar, value: scalar });
const campaign = z.object({
  id: scalar,
  name: scalar,
  status: z.string().nullish(),
  effective_status: z.string().nullish(),
  objective: scalar,
  daily_budget: scalar,
  lifetime_budget: scalar,
  issues_info: z.array(z.unknown()).nullish(),
  error: z.unknown(),
});
const insights = z.object({
  ad_id: scalar,
  ad_name: scalar,
  spend: scalar,
  impressions: scalar,
  clicks: scalar,
  ctr: scalar,
  cpc: scalar,
  cpm: scalar,
  frequency: scalar,
  actions: z.array(action).nullish(),
  cost_per_action_type: z.array(action).nullish(),
});
const ad = z.object({
  id: scalar,
  name: scalar,
  status: scalar,
  effective_status: scalar,
});

export type Campaign = z.infer<typeof campaign>;
export type Insights = z.infer<typeof insights>;
export type Action = z.infer<typeof action>;
export type Ad = z.infer<typeof ad>;

/** Keep response extensions in the wire result while typing the consumed fields. */
export function readCampaign(value: unknown): Campaign {
  const raw = z.record(z.unknown()).parse(value);
  return { ...raw, ...campaign.parse(raw) };
}

/** Meta's first insights row, with provider extensions retained in the response. */
export function readInsights(value: unknown): Insights | null {
  const rows = z
    .object({ data: z.array(z.record(z.unknown())).nullish() })
    .parse(value).data;
  const row = rows?.[0];
  return row ? { ...row, ...insights.parse(row) } : null;
}

/** Typed ad and ad-insight lists at the Graph response boundary. */
export function readAdLists(ads: unknown, metrics: unknown) {
  return {
    adsJson: z.object({ data: z.array(ad).nullish() }).parse(ads),
    adInsightsJson: z
      .object({ data: z.array(insights).nullish() })
      .parse(metrics),
  };
}
