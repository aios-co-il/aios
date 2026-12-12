/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake rows and Supabase answers */

/** A small seeded PRNG (mulberry32). */
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Picks one item with the generator. */
function pick<T>(r: () => number, items: Array<T>): T {
  return items[Math.floor(r() * items.length)];
}

const TYPES = [
  "facebook_insights",
  "google_ads",
  "google_analytics",
  "google_search_console",
  "ahrefs",
  "ahrefs",
  "ahrefs",
  "ahrefs",
  null,
  "unknown",
];
const DOMAINS = [undefined, "a.co.il", "https://www.a.co.il/x", "b.com"];

/** Builds one seeded keyword row. */
function keywordRow(r: () => number) {
  return {
    keyword: pick(r, ["k1", "k2", undefined]),
    position: pick(r, [1, 5, null]),
    position_prev_month: pick(r, [3, null]),
    traffic: pick(r, [10, undefined]),
    volume: pick(r, [100, undefined]),
    url: pick(r, ["/p", undefined]),
  };
}

/** Builds one report row with keywords or only a snapshot. */
function report(r: () => number, i: number) {
  return {
    domain: pick(r, ["a.co.il", "www.b.com", "c.net"]),
    report_date: pick(r, [`2026-1${i}-01`, null]),
    received_at: "2026-12-01T00:00:00Z",
    metadata: r() < 0.5 ? { ahrefs_project_id: 7, used_mode: "exact" } : null,
    report_data: {
      snapshot: { dr: Math.floor(r() * 90), org_traffic: 5 },
      organic_keywords: r() < 0.5 ? [keywordRow(r), keywordRow(r)] : undefined,
      tracked_keywords: r() < 0.3 ? [keywordRow(r)] : "bad",
    },
  };
}

/** Builds a seeded case: tables plus the answers each table's calls get. */
export function makeCase(seed: number) {
  const r = prng(seed);
  const tables = Array.from({ length: 1 + Math.floor(r() * 4) }, (_, i) => {
    const type = pick(r, TYPES);
    const cid = r() < 0.85 ? `c${i}` : undefined;
    const settings: any = {
      data_source: pick(r, [
        "ahrefs_reports",
        "seo_unified",
        "seo_unified",
        "api",
      ]),
      last_sync_at: pick(r, [
        undefined,
        "2026-12-10T08:00:00Z",
        "2026-11-01T08:00:00Z",
      ]),
      domain: pick(r, DOMAINS),
      ahrefs_project_id: pick(r, [undefined, undefined, 42]),
      ahrefs_mode: pick(r, [undefined, "subdomains"]),
      country: pick(r, [undefined, "us"]),
      reportType: pick(r, [undefined, "keywords"]),
    };
    const where = pick(r, ["clientId", "client_id", "table"]);
    if (where !== "table") {
      settings[where] = cid;
    }
    return {
      id: `t${i}`,
      name: pick(r, [`Table ${i}`, `seo a.co.il ${i}`]),
      integration_type: type,
      integration_settings: r() < 0.9 ? settings : undefined,
      client_id: where === "table" ? cid : undefined,
      tenant_id: r() < 0.9 ? "tenant-1" : null,
    };
  });
  const per = tables.map((_, i) => ({
    client:
      r() < 0.85
        ? {
            tenant_id: pick(r, ["tenant-1", "tenant-2"]),
            agency_id: r() < 0.5 ? `a${i}` : null,
            website: pick(r, DOMAINS),
            ahrefs_domain: pick(r, DOMAINS),
          }
        : null,
    agency: [{ accessing_tenant_id: "tenant-3", source_tenant_id: "tenant-1" }],
    reports:
      r() < 0.15
        ? []
        : Array.from({ length: 1 + Math.floor(r() * 3) }, (_, k) =>
            report(r, k),
          ),
    readError: r() < 0.1,
    insertError: r() < 0.1,
    invokeError: r() < 0.2,
    fetchData: {
      projectId: pick(r, [undefined, 99]),
      tracked_count: pick(r, [undefined, 3]),
      error: r() < 0.1 ? "quota" : undefined,
    },
    adsFailure: r() < 0.3,
  }));
  return { tables, per, category: pick(r, ["seo", "ads"]) };
}
