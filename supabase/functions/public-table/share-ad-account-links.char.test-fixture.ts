import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { pick, rng } from "../_shared/testing/seeded.ts";
import type { ShareTableRow } from "./share-ad-account-links.ts";

const IDS = [
  "aaaaaaaa-0000-4000-8000-000000000001",
  "11111111-2222-3333-4444-555555555555",
  "not-a-uuid",
  "",
  null,
  undefined,
  42,
];

const URLS = [
  null,
  "https://business.facebook.com/adsmanager?act=1",
  "https://ads.google.com/aw/overview?__e=123",
  "https://evil.example/ads",
  "javascript:alert(1)",
];

/** A seeded crm_tables row as public-table loads it. */
function tableRow(r: () => number): Record<string, unknown> {
  const settings: Record<string, unknown> = {};
  for (const key of ["clientId", "client_id", "ad_account_id", "customer_id"]) {
    if (r() < 0.45) {
      settings[key] =
        r() < 0.4 ? IDS[1] : pick(r, [...IDS, "act_77", 1234567890, { x: 1 }]);
    }
  }
  return {
    integration_type: pick(r, [
      "facebook_insights",
      "facebook_ecommerce",
      "google_ads",
      "google_analytics",
      null,
    ]),
    integration_settings: r() < 0.1 ? null : settings,
  };
}

/** The seeded shared table and the answers its reads get. */
export type LinksCase = {
  table: ShareTableRow;
  client: { data: unknown; error: unknown };
  tables: { data: unknown; error: unknown };
};

/** Builds the case for one seed. */
export function linksCase(seed: number): LinksCase {
  const r = rng(seed);
  const base = tableRow(r);
  const table = {
    ...base,
    tenant_id: r() < 0.75 ? IDS[0] : pick(r, IDS),
    client_id: r() < 0.5 ? IDS[1] : pick(r, IDS),
  } as ShareTableRow;
  const clientFails = r() < 0.15;
  const tablesFail = r() < 0.15;
  const count = Math.floor(r() * 4);
  return {
    table,
    client: {
      data:
        clientFails || r() < 0.3
          ? null
          : { meta_ads_url: pick(r, URLS), google_ads_url: pick(r, URLS) },
      error: clientFails ? { message: "client read failed" } : null,
    },
    tables: {
      data: tablesFail
        ? null
        : r() < 0.1
          ? null
          : Array.from({ length: count }, () => tableRow(r)),
      error: tablesFail ? { message: "tables read failed" } : null,
    },
  };
}

/** A client that records every query call and answers the case's results. */
export function recordingClient(c: LinksCase, log: Array<unknown>) {
  /** One query on `table`, recording each call. */
  function query(table: string) {
    const builder: Record<string, unknown> = {};
    for (const name of ["select", "eq", "or", "in", "order"]) {
      builder[name] = (...args: Array<unknown>) => {
        log.push([table, name, args]);
        return builder;
      };
    }
    builder.maybeSingle = () => {
      log.push([table, "maybeSingle"]);
      return Promise.resolve(c.client);
    };
    builder.then = (resolve: (value: unknown) => unknown) =>
      Promise.resolve(c.tables).then(resolve);
    return builder;
  }
  return { from: query } as unknown as SupabaseClient;
}
