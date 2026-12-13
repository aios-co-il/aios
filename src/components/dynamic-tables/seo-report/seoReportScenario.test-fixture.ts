/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake rows */
import { connections } from "./seoReportConnections.test-fixture";

/** A seeded random source with pick and count helpers. */
export function seeded(seed: number) {
  let s = seed;
  /** Next number in [0, 1). */
  function r() {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** One random item of a list. */
  function pick<T>(a: Array<T>): T {
    return a[Math.floor(r() * a.length)];
  }
  /** A random whole number from 0 to max. */
  function n(max: number) {
    return Math.floor(r() * (max + 1));
  }
  return { r, pick, n };
}

const DOMAINS = [
  "acme.co.il",
  "shop.acme.co.il",
  "beta.com",
  "gamma.org",
  "dmm.co.il",
];
const NAMES = ["אקמי", "Beta", "גמא", "acme", "דלתא", "Zeta"];
const SITES = [
  null,
  "",
  "https://www.acme.co.il/home",
  "beta.com",
  "http://gamma.org/",
  "dmm.co.il",
];
/** The seeded random helpers. */
export type Rng = ReturnType<typeof seeded>;

/** A random stored report body. */
function reportData({ r, pick }: Rng) {
  /** A random keyword row. */
  function kw() {
    return {
      keyword: pick(["seo", "קידום", 7, null]),
      position: pick([1, 5, 12, null]),
      position_prev_month: pick([null, 3, 5, 15]),
      traffic: pick([null, 1200, 0]),
      volume: pick([null, 5400]),
      kd: pick([10, 30, 70, null]),
    };
  }
  return {
    domain: pick([undefined, ...DOMAINS]),
    project_name: pick([undefined, "Proj"]),
    html: r() < 0.2 ? "<p onclick='x'>hi<script>bad()</script></p>" : undefined,
    snapshot:
      r() < 0.8
        ? {
            dr: pick([undefined, 44]),
            org_traffic: pick([undefined, 12345]),
            org_keywords_top3: pick([undefined, 3]),
            org_keywords_total: pick([null, 99]),
            backlinks_live: pick([undefined, 5000]),
          }
        : undefined,
    traffic_history:
      r() < 0.6
        ? [
            { date: "2026-01-01", traffic: 10 },
            { date: null, traffic: null },
          ]
        : "x",
    organic_keywords:
      r() < 0.7 ? Array.from({ length: pick([1, 3, 22]) }, kw) : undefined,
  };
}

/** Builds a random tenant: clients, reports, projects and connections. */
export function makeScenario(seed: number) {
  const rng = seeded(seed);
  const { r, pick, n } = rng;
  /** A random client. */
  function mk(i: number, agency: string | null) {
    return {
      id: `c${seed}-${i}`,
      name: pick(NAMES) + i,
      agency_id: agency,
      website: pick(SITES),
      is_seo_client: pick([true, false, null]),
    };
  }
  const own = Array.from({ length: n(4) }, (_, i) =>
    mk(i, pick([null, "ag1"])),
  );
  const sharedAgencies = r() < 0.4 ? ["ag2"] : [];
  const sharedClients = Array.from({ length: n(2) }, (_, i) =>
    mk(10 + i, "ag2"),
  );
  const all = [...own, ...sharedClients];
  const reports: any = {};
  for (const c of all) {
    reports[c.id] = Array.from({ length: pick([0, 0, 1, 2, 3]) }, (_, i) => ({
      id: `r${i}`,
      domain: pick([null, ...DOMAINS]),
      received_at: `2026-0${1 + i}-15T10:00:00Z`,
      report_data: r() < 0.9 ? reportData(rng) : null,
    }));
  }
  const scope: any = {};
  for (const c of all) {
    scope[c.id] = { accessibleTenantIds: r() < 0.5 ? ["t2"] : [] };
  }
  const gsc = connections(rng, "gsc");
  const ga = connections(rng, "ga");
  return {
    tenantId: pick(["t1", "t1", null]),
    slug: pick(["", "acme"]),
    own,
    ownError: r() < 0.05,
    sharedAgencies,
    sharedClients,
    reports,
    scope,
    projects: Array.from({ length: n(3) }, (_, i) => ({
      project_id: 100 + i,
      project_name: "P" + i,
      domain: pick(["", ...DOMAINS]),
      url: "",
    })),
    integrations: { google_search_console: gsc, google_analytics: ga },
    snapMode: n(2),
    crmError: r() < 0.25,
    assigned:
      r() < 0.2 ? all.filter(() => r() < 0.5).map((c) => c.id) : undefined,
    stepSeed: Math.floor(r() * 1e9),
  };
}
