// Seeded scenarios for handler.characterization.test.ts: callers, methods,
// report shapes (every field alias), stored rows and failing queries.
// deno-lint-ignore-file no-explicit-any
import type { Scenario } from "./characterization-network.test-fixture.ts";
import { reportOf } from "./characterization-report.test-fixture.ts";

/** A small seeded PRNG (mulberry32), so every run sees the same scenarios. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Rand = () => number;
/** One of `xs`, by the generator. */
export function pick<T>(r: Rand, xs: Array<T>): T {
  return xs[Math.floor(r() * xs.length)];
}
/** True with probability `p`. */
export function chance(r: Rand, p: number): boolean {
  return r() < p;
}

const FAILABLE = [
  "GET ahrefs_reports:tenant_id",
  "GET ahrefs_reports:client_id",
  "GET ahrefs_reports:id,client_id",
  "GET tenants:id:slug",
  "GET tenants:id",
  "PATCH ahrefs_reports",
  "POST ahrefs_reports",
  "GET crm_tables:id,integration_settings",
  "POST crm_tables",
  "DELETE crm_records",
  "POST crm_records",
];

/** Stored rows the handler may read. */
function dataOf(r: Rand, n: number): Record<string, unknown> {
  const d: Record<string, unknown> = {};
  if (chance(r, 0.5)) {
    d["GET ahrefs_reports:tenant_id"] = [{ tenant_id: "T-prev" }];
  }
  if (chance(r, 0.6)) {
    d["GET tenants:id:slug"] = { id: "T-mc" };
  }
  if (chance(r, 0.6)) {
    d["GET tenants:id"] = { id: "T-first" };
  }
  if (chance(r, 0.5)) {
    d["GET ahrefs_reports:client_id"] = [{ client_id: "C-prev" }];
  }
  if (chance(r, 0.5)) {
    d["GET ahrefs_reports:id,client_id"] = [
      { id: `R-${n}`, client_id: pick(r, [null, "C-old"]) },
    ];
  }
  d["POST ahrefs_reports"] = chance(r, 0.9) ? [{ id: `new-${n}` }] : [];
  if (chance(r, 0.7)) {
    d["GET crm_tables:id,integration_settings"] = [
      {
        id: "tb-1",
        integration_settings: {
          targetDomain: pick(r, ["a.co", "b.co", "x.co"]),
        },
      },
      ...(chance(r, 0.4) ? [{ id: "tb-2", integration_settings: null }] : []),
    ];
  }
  return d;
}

/** The token a caller sends; only the service key gets past the gate. */
function tokenOf(r: Rand): string | undefined {
  return pick(r, [
    "svc-key",
    "svc-key",
    "svc-key",
    "svc-key",
    "svc-key",
    "svc-key",
    "anon",
    undefined,
  ]);
}

/** `count` seeded scenarios. */
export function scenarios(count: number): Array<Scenario> {
  const out: Array<Scenario> = [];
  for (let n = 0; n < count; n++) {
    const r = rng(9000 + n);
    const roll = r();
    const reports = Array.from({ length: pick(r, [1, 1, 2, 3]) }, () =>
      reportOf(r),
    );
    out.push({
      name: `s${n}`,
      options: roll < 0.03,
      method: roll < 0.06 ? "GET" : "POST",
      token: tokenOf(r),
      rawBody: chance(r, 0.03) ? "{not json" : undefined,
      body: reports.length === 1 && chance(r, 0.6) ? reports[0] : reports,
      data: dataOf(r, n),
      fail: FAILABLE.filter(() => chance(r, 0.07)),
      down: chance(r, 0.02),
    });
  }
  return out;
}
