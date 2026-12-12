// The seeded worlds for handler.characterization.test.ts: one request to the
// served handler, the rows its database holds and what the Graph API answers.
/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  graphWorld,
  integrations,
  type GraphWorld,
} from "./characterization-services.test-fixture.ts";

/** One request and the services it meets. */
export type EcommerceWorld = {
  method: string;
  auth: string | null;
  rawBody: string;
  /** Bearer token → user id that /auth/v1/user accepts. */
  users: Record<string, string>;
  tables: Record<string, Array<Record<string, unknown>>>;
  /** Table answered with a PostgREST error, per method (`GET crm_tables`). */
  fail: Array<string>;
  graph: GraphWorld;
};

/** mulberry32: the same numbers for the same seed. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const RANGES = [
  "today",
  "yesterday",
  "this_week",
  "last_week",
  "last_7_days",
  "last_14_days",
  "this_month",
  "last_30_days",
  "last_60_days",
  "last_90_days",
  "last_120_days",
  "lifetime",
  undefined,
];

/** The world for one seed. */
export function ecommerceWorld(seed: number): EcommerceWorld {
  const r = seeded(seed);

  /** One item of `l`, by the seed. */
  function pick<T>(l: Array<T>): T {
    return l[Math.floor(r() * l.length)];
  }

  const table = {
    id: "t1",
    tenant_id: "org1",
    integration_type: r() < 0.9 ? "facebook_ecommerce" : "facebook_insights",
    last_sync_at: null,
    integration_settings: {
      ad_account_id: pick(["act_11", "11", undefined, "act_11"]),
      date_range: pick(RANGES),
      integration_id: pick([undefined, "i1", "i2"]),
    },
  };
  return {
    method: r() < 0.04 ? "OPTIONS" : "POST",
    auth: pick([
      "Bearer user-a",
      "Bearer user-a",
      "Bearer service-key",
      "Bearer service-key",
      "Bearer bad",
      null,
    ]),
    rawBody: r() < 0.05 ? "not json" : JSON.stringify(bodyOf(r, pick)),
    users: { "user-a": "11111111-1111-4111-8111-111111111111" },
    tables: {
      crm_tables: r() < 0.9 ? [table] : [],
      tenant_integrations: integrations(r),
      crm_fields: r() < 0.5 ? [{ id: "f1", table_id: "t1", key: "spend" }] : [],
      tenant_users: [{ tenant_id: "org1", user_id: "u", role: "member" }],
    },
    fail: [
      "GET crm_tables",
      "POST crm_records",
      "DELETE crm_records",
      "PATCH crm_tables",
      "POST crm_fields",
    ].filter(() => r() < 0.05),
    graph: graphWorld(r, pick),
  };
}

/** The request body: a report screen's range, a cron slice or nothing. */
function bodyOf(r: () => number, pick: <T>(l: Array<T>) => T): unknown {
  const body: any = {
    table_id: r() < 0.93 ? pick(["t1", "t1", "t9"]) : undefined,
  };
  if (r() < 0.4) {
    body.start_date = pick(["2026-11-01", "2026-12-01", "2025-01-01", "bad"]);
    body.end_date = pick(["2026-11-30", "2026-12-09", "2026-12-31"]);
  }
  if (r() < 0.5) {
    body._internal_cron = true;
    body.scheduled_history_from = "2026-06-01";
    body.scheduled_synced_through = pick([undefined, "2026-12-08"]);
    body.scheduled_lookback_on = pick([undefined, "2026-12-10"]);
  }
  if (r() < 0.3) {
    body.update_last_sync = false;
  }
  return body;
}
