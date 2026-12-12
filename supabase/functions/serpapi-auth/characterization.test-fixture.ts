// Seeded scenarios for handler.characterization.test.ts: caller, tenant
// lookup, action, body, stored integrations and the provider answers.
import type {
  Canned,
  Scenario,
} from "./characterization-network.test-fixture.ts";

/** A deterministic random source for a seed (mulberry32). */
function rand(seed: number) {
  let a = seed >>> 0;
  function next(): number {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function pick<T>(xs: ReadonlyArray<T>): T {
    return xs[Math.floor(next() * xs.length)];
  }
  return { next, pick, chance: (p: number) => next() < p };
}
type Rand = ReturnType<typeof rand>;

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const USER = "33333333-3333-4333-8333-333333333333";

/** A stored integration row of the type, or none. */
function integration(r: Rand, type: string) {
  if (r.chance(type === "serpapi" ? 0.25 : 0.4)) {
    return undefined;
  }
  return {
    id: `${type}-row`,
    is_active: r.chance(0.7),
    api_key: type === "serpapi" && r.chance(0.7) ? "serp-key" : null,
    settings: r.pick([
      null,
      { email: "seo@x.co", password: "pw" },
      { email: "seo@x.co" },
      { email: "seo@x.co", password: "pw", balance: 3, keep: "me" },
    ]),
    created_at: "2026-11-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
  };
}

/** A DataForSEO user_data answer. */
function dataforseo(r: Rand): Canned {
  return r.pick<Canned>([
    "throw",
    "html",
    { status: 401, body: { status_message: "Bad login" } },
    { status: 401, body: {} },
    { status: 200, body: { status_code: 40100, status_message: "Denied" } },
    { status: 200, body: { status_code: 40100 } },
    { status: 200, body: { status_code: 20000, tasks: [] } },
    {
      status: 200,
      body: {
        status_code: 20000,
        tasks: [
          {
            result: [
              {
                login: "seo",
                timezone: "UTC",
                money: r.pick([
                  { balance: 12.5, currency: "USD" },
                  { balance: 0 },
                ]),
                limits: { day: 1000 },
              },
            ],
          },
        ],
      },
    },
  ]);
}

/** A SerpApi account answer. */
function serpapi(r: Rand): Canned {
  return r.pick<Canned>([
    "throw",
    { status: 401, body: { error: "bad key" } },
    { status: 200, body: { account_email: "c@d.co", plan: "free" } },
    {
      status: 200,
      body: {
        account_email: "a@b.co",
        plan: "dev",
        searches_per_month: 5000,
        this_month_usage: 1200,
      },
    },
  ]);
}

/** `count` deterministic scenarios. */
export function scenarios(count: number): Array<Scenario> {
  return Array.from({ length: count }, (_, i) => {
    const r = rand(i + 1);
    const s: Scenario = {
      name: `s${i}`,
      auth: r.pick([undefined, "Bearer bad", ...Array(6).fill("Bearer good")]),
      action: r.pick([
        undefined,
        "status",
        "connect",
        "connect",
        "disconnect",
        "account",
        "account",
        "nope",
      ]),
      body: r.pick([
        {},
        { email: "seo@x.co" },
        { email: "seo@x.co", password: "pw" },
        { email: "seo@x.co", password: "pw" },
      ]),
      users: { good: USER },
      activeTenant: r.chance(0.6) ? TENANT : null,
      memberTenant: r.chance(0.7) ? r.pick([TENANT, OTHER]) : null,
      integrations: {
        dataforseo: integration(r, "dataforseo"),
        serpapi: integration(r, "serpapi"),
      },
      failWrites: r.chance(0.1),
      dataforseo: dataforseo(r),
      serpapi: serpapi(r),
    };
    const tail = r.next();
    if (tail < 0.03) {
      s.options = true;
    } else if (tail < 0.06) {
      s.rawBody = "{not json";
    }
    return s;
  });
}
