import type {
  Answer,
  Scenario,
} from "./characterization-network.test-fixture.ts";
import { providerAnswers } from "./characterization-serp.test-fixture.ts";

// Seeded scenarios for handler.characterization.test.ts: callers, bodies,
// tenant integrations, rank-tracking rows and provider answers.

export const TENANT = "11111111-1111-4111-8111-111111111111";

/** Deterministic PRNG (mulberry32) so every run sees the same scenarios. */
export function seeded(seed: number) {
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
  const chance = (p: number) => random() < p;
  return { random, pick, chance };
}

/** `count` scenarios, each from its own seed. */
export function scenarios(count: number): Array<Scenario> {
  return Array.from({ length: count }, (_, seed) => scenario(seed));
}

/** One request and the world it meets. */
function scenario(seed: number): Scenario {
  const r = seeded(seed);
  const { pick, chance } = r;
  const keywords = Array.from(
    { length: Math.floor(r.random() * 4) },
    (_, i) => ({
      id: `kw-${i}`,
      keyword: pick(["נעליים", "shoes", "רופא שיניים", "dentist"]) + i,
      current_position: chance(0.6) ? 1 + Math.floor(r.random() * 30) : null,
      best_position: chance(0.5) ? 1 + Math.floor(r.random() * 30) : null,
      worst_position: chance(0.5) ? 1 + Math.floor(r.random() * 30) : null,
    }),
  );
  const keyword = chance(0.85) ? pick(["נעליים", "shoes"]) : undefined;
  const body = {
    action: pick([
      "test",
      "search",
      "search",
      "bulk_search",
      "bulk_search",
      "x",
    ]),
    tenant_id: pick([TENANT, TENANT, "not-a-uuid", undefined]),
    keyword,
    domain: chance(0.85)
      ? pick(["https://www.Example.co.il", "example.co.il"])
      : undefined,
    country: pick(["il", "us", "xx", undefined]),
    language: pick(["he", "en", "zz", undefined]),
    device: pick(["mobile", "desktop", undefined]),
    projectId: chance(0.85) ? "proj-1" : undefined,
    keywordIds: chance(0.3) ? ["kw-0"] : undefined,
  };
  const integration = pick([
    "dataforseo",
    "dataforseo",
    "serpapi",
    "serpapi",
    "none",
    "dfs-nocreds",
  ]);
  return {
    name: `seed-${seed}`,
    options: chance(0.03),
    token: pick([
      "svc-key",
      "svc-key",
      "user-ok",
      "user-ok",
      "user-ok",
      "user-bad",
      undefined,
    ]),
    rawBody: chance(0.04) ? "{not json" : undefined,
    body,
    data: {
      "GET user_active_tenant": chance(0.9) ? [{ tenant_id: TENANT }] : [],
      "GET tenant_users": chance(0.5) ? [{ tenant_id: TENANT }] : [],
      "GET tenant_integrations:dataforseo":
        integration === "dataforseo"
          ? [{ settings: { email: "a@b.c", password: "pw" } }]
          : integration === "dfs-nocreds"
            ? [{ settings: { email: "a@b.c" } }]
            : [],
      "GET tenant_integrations:serpapi":
        integration === "serpapi" || chance(0.2)
          ? [{ api_key: "serp-key" }]
          : [],
      "GET rank_tracking_projects": chance(0.85)
        ? [
            {
              id: "proj-1",
              domain: pick(["https://www.Example.co.il", "example.co.il"]),
              country: pick(["il", "us", "xx"]),
              language: pick(["he", "en", "zz"]),
              device: pick(["mobile", "desktop"]),
            },
          ]
        : [],
      "GET rank_tracking_keywords": keywords,
    },
    fail: chance(0.1)
      ? [
          pick([
            "GET rank_tracking_keywords",
            "PATCH rank_tracking_keywords",
            "POST rank_tracking_history",
          ]),
        ]
      : [],
    ext: providerAnswers(r, [
      keyword ?? "",
      ...keywords.map((k) => k.keyword),
    ]) as Record<string, Answer>,
    down: chance(0.04) ? [pick(["api.dataforseo.com", "serpapi.com"])] : [],
  };
}
