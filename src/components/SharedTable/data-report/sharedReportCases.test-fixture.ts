/* eslint-disable @typescript-eslint/no-explicit-any -- loose seeded cases */
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";

/** The current case and every distinct prop set the children got. */
export const sr: { c: any; log: Array<string>; last: Map<string, string> } = {
  c: null,
  log: [],
  last: new Map(),
};

/** Records a child's props when they differ from its last render. */
export function logProps(name: string, props: Record<string, unknown>) {
  const text = JSON.stringify(props, (_k, v) =>
    typeof v === "function" ? "fn" : v,
  );
  if (sr.last.get(name) !== text) {
    sr.last.set(name, text);
    sr.log.push(name + " " + text);
  }
}

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** A seeded ads or analytics row. */
function row(r: () => number, i: number): any {
  const level = pickOf(r, ["campaign", "adset", "ad", undefined]);
  return {
    id: `r${i}`,
    data: {
      date: `2026-12-${String(1 + Math.floor(r() * 10)).padStart(2, "0")}`,
      entity_level: level,
      campaign_id: pickOf(r, ["c1", "c2"]),
      campaign_name: pickOf(r, ["קמפיין חורף", "Trip to Europe", "Asia tours"]),
      adset_id: "s1",
      ad_id: "a1",
      impressions: Math.floor(r() * 5000),
      clicks: Math.floor(r() * 90),
      spend: Math.floor(r() * 400),
      leads: Math.floor(r() * 6),
      sessions: Math.floor(r() * 300),
    },
  };
}

/** One seeded report: table, payload, props and the actions. */
export function sharedReportCase(seed: number): any {
  const r = prng(seed * 2789 + 41);
  return {
    table: {
      id: "t1",
      name: "דוח",
      integration_type: pickOf(r, [
        "facebook_insights",
        "facebook_ecommerce",
        "google_ads",
        "google_analytics",
        null,
        "manual",
      ]),
      integration_settings: pickOf(r, [null, { currency: "USD" }, {}]),
    },
    data: {
      records:
        r() < 0.1
          ? undefined
          : Array.from({ length: Math.floor(r() * 8) }, (_, i) => row(r, i)),
      fields: [{ field_key: "spend", field_label: "הוצאה" }],
      ad_account_links: [],
    },
    dates: pickOf(r, [{ filter: "last_7_days" }, { filter: "this_month" }]),
    ready: r() < 0.85,
    summaryOnly: r() < 0.25,
    previous: pickOf(r, [
      { records: null, failed: false },
      { records: [], failed: false },
      { records: null, failed: true },
      { records: "same", failed: false },
    ]),
    actions: Array.from({ length: 5 }, () => r()),
  };
}
