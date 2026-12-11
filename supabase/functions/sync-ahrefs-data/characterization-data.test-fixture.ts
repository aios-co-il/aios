// Seeded data for the sync-ahrefs-data characterization: the PRNG, stored
// ahrefs_reports rows and Ahrefs API answers.

/** A seeded random source with pick and chance helpers. */
export type Random = {
  random: () => number;
  pick: <T>(list: ReadonlyArray<T>) => T;
  chance: (p: number) => boolean;
};

/** Deterministic PRNG (mulberry32) so every run sees the same scenarios. */
export function seeded(seed: number): Random {
  let state = seed >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = <T>(list: ReadonlyArray<T>): T =>
    list[Math.floor(random() * list.length)];
  return { random, pick, chance: (p) => random() < p };
}

/** `n` keyword rows with optional fields left out at random. */
function keywords(r: Random, n: number): Array<Record<string, unknown>> {
  const opt = (v: unknown) => (r.chance(0.7) ? v : undefined);
  return Array.from({ length: n }, (_, i) => ({
    keyword: opt(`kw ${i}`),
    position: opt(1 + Math.floor(r.random() * 40)),
    position_prev_month: opt(1 + Math.floor(r.random() * 40)),
    traffic: opt(i * 3),
    traffic_prev_month: opt(i),
    volume: opt(100 + i),
    kd: opt(i % 90),
    cpc: opt(i / 10),
    url: opt(`https://example.co.il/p${i}`),
  }));
}

/** Stored reports, newest first, some with keywords and some snapshot only. */
export function reportRows(r: Random): Array<Record<string, unknown>> {
  const count = Math.floor(r.random() * 4);
  return Array.from({ length: count }, (_, i) => {
    const big = r.chance(0.05);
    const organic = r.chance(0.5) ? keywords(r, big ? 520 : 3) : undefined;
    return {
      id: `rep-${i}`,
      domain: r.pick([
        "https://www.example.co.il/x",
        "example.co.il",
        "other.com",
        null,
      ]),
      report_date: r.chance(0.8) ? `2026-12-0${i + 1}` : null,
      received_at: `2026-12-0${i + 1}T08:00:00Z`,
      report_data: r.chance(0.9)
        ? {
            organic_keywords: organic,
            tracked_keywords: r.chance(0.3) ? keywords(r, 2) : "x",
            snapshot: r.chance(0.8)
              ? {
                  dr: 40 + i,
                  org_traffic: 1000,
                  org_keywords_top3: 3,
                  org_keywords_top10: 9,
                  org_keywords_total: 70,
                  referring_domains: 12,
                  backlinks_live: 99,
                  backlinks_all_time: 300,
                }
              : undefined,
          }
        : null,
    };
  });
}

/** One Ahrefs API answer: a list report, an overview, something else or an error. */
export function ahrefsAnswer(r: Random): {
  s: number;
  b: unknown;
  text?: boolean;
} {
  if (r.chance(0.12)) {
    return { s: r.pick([401, 403, 429]), b: "upstream error", text: true };
  }
  const rows = Array.from({ length: r.chance(0.04) ? 510 : 2 }, (_, i) => ({
    n: i,
    url: `u${i}`,
  }));
  const kind = r.pick([
    "keywords",
    "backlinks",
    "refdomains",
    "metrics",
    "metrics",
    "other",
  ]);
  if (kind === "metrics") {
    return {
      s: 200,
      b: {
        metrics: r.chance(0.5)
          ? {
              domain_rating: 41,
              ahrefs_rank: 9,
              org_traffic: 100,
              org_keywords: 7,
              backlinks: 5,
              refdomains: 3,
              org_cost: 12,
            }
          : {
              domain_rating: 41,
              organic_traffic: 80,
              organic_keywords: 6,
              referring_domains: 2,
              organic_value: 10,
            },
      },
    };
  }
  return { s: 200, b: kind === "other" ? { other: 1 } : { [kind]: rows } };
}
