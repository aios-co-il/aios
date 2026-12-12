// Scenario grid for handler.characterization.test.ts: every action body
// (valid, partial, unknown) against each row set and Meta answer set, plus
// the unconfirmed, unauthenticated, tenantless, bad JSON and OPTIONS cases.
import {
  BASE,
  DATA_SETS,
  GRAPH_SETS,
} from "./characterization-data.test-fixture.ts";
import type { Scenario } from "./characterization-network.test-fixture.ts";

const media = {
  client_id: "cl1",
  media_id: "m1",
  page_id: "pg",
  message: "hi",
};
const dup = (source_ad_id: string, extra: Record<string, unknown> = {}) => ({
  action: "duplicate_ad_variants",
  source_ad_id,
  variants: [{ primary_text: "a" }],
  ...extra,
});

const BODIES: Array<Record<string, unknown>> = [
  { action: "create_campaign", client_id: "cl1", name: "C" },
  {
    action: "create_campaign",
    client_id: "cl1",
    name: "C",
    daily_budget: "12.345",
    status: "ACTIVE",
    objective: "OUTCOME_SALES",
  },
  { action: "create_campaign", name: "C" },
  {
    action: "create_adset",
    campaign_id: "c1",
    name: "A",
    targeting: { geo: 1 },
    daily_budget: 5,
  },
  {
    action: "create_adset",
    campaign_id: "c1",
    name: "A",
    targeting: { geo: 1 },
    start_time: "s",
    end_time: "e",
  },
  { action: "create_adset", campaign_id: "c1", name: "A" },
  { action: "create_ad", adset_id: "as1", creative_id: "cr1", name: "Ad" },
  { action: "create_ad", adset_id: "as1" },
  { action: "create_creative_from_media", ...media },
  {
    action: "create_creative_from_media",
    ...media,
    link: "https://x",
    lead_form_id: "f1",
    name: "N",
    call_to_action_type: "SIGN_UP",
  },
  {
    action: "create_creative_from_media",
    client_id: "cl1",
    page_id: "pg",
    message: "hi",
  },
  { action: "replace_lead_form", ad_id: "ad9", new_form_id: "f2" },
  { action: "replace_lead_form", ad_id: "ad9" },
  { action: "update_budget", entity_id: "c1", daily_budget: 30 },
  { action: "update_budget", entity_id: "c1", lifetime_budget: 300 },
  { action: "update_budget", entity_id: "c1" },
  { action: "pause", entity_id: "c1" },
  { action: "resume", entity_id: "c1" },
  { action: "pause" },
  dup("ad1", {
    variants: [
      { primary_text: "a" },
      { primary_text: "b", headline: "h", name: "N2" },
      { primary_text: "c" },
    ],
  }),
  dup("ad2", {
    variants: [{ primary_text: "a" }, { headline: "x" }],
    daily_budget: 40,
    budget_level: "adset",
    status: "ACTIVE",
  }),
  dup("ad1", { daily_budget: "nan" }),
  dup("ad1", { daily_budget: 9 }),
  dup("ad3"),
  dup("ad4"),
  dup("ad5"),
  dup("ad1", { variants: [] }),
  { action: "duplicate_ad_variants", source_ad_id: "ad1" },
  { action: "duplicate_ad_variants" },
  { action: "nope" },
  { action: ["pause"], entity_id: "c1" },
  { action: "toString" },
  { action: "__proto__" },
  {},
  { action: 5 },
];

/** Every scenario, in a fixed order (the digest depends on it). */
export function scenarios(): Array<Scenario> {
  const out: Array<Scenario> = [];
  for (const b of BODIES) {
    for (const data of Object.values(DATA_SETS)) {
      for (const g of Object.values(GRAPH_SETS)) {
        out.push({
          body: { tenant_id: "t1", confirmed: true, ...b },
          data,
          ...g,
        });
      }
    }
  }
  const ok = { data: BASE, ...GRAPH_SETS.ok };
  for (const b of BODIES.slice(0, 3)) {
    out.push({ body: { tenant_id: "t1", ...b }, ...ok });
  }
  const pause = { confirmed: true, action: "pause", entity_id: "c" };
  out.push({ noAuth: true, body: { tenant_id: "t1", ...pause }, ...ok });
  out.push({ body: pause, ...ok });
  out.push({ raw: "{", ...ok });
  out.push({
    noSign: true,
    body: { tenant_id: "t1", confirmed: true, ...BODIES[8] },
    ...ok,
  });
  out.push({ options: true, ...ok });
  return out;
}
