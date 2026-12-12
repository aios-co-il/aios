// Seeded scenarios for handler.characterization.test.ts: callers, actions,
// bodies, the caller's active tenant, the stored integration and the Ahrefs
// answer each request meets.
import { seededRandom } from "../_shared/fb-insights/seeded-random.test-fixture.ts";
import type { Scenario } from "../sync-ahrefs-data/characterization-network.test-fixture.ts";

/** A scenario of sync-ahrefs-data's recording network plus the ?action=. */
export type AuthScenario = Scenario & { action: string | null };

const TENANT = "11111111-1111-4111-8111-111111111111";
const ACTIONS = [
  "test",
  "connect",
  "status",
  "disconnect",
  "fetch-keywords",
  "fetch-keywords",
  "other",
  null,
];
const ERRORS = [
  "API units limit reached",
  "Units left: 0",
  "units left:  0 today",
  "bad target",
];

/** The Ahrefs answer: a JSON body, or an error text with a status. */
function ahrefsOf(pick: <T>(l: ReadonlyArray<T>) => T, ok: boolean) {
  if (ok) {
    return { s: 200, b: { domain_rating: { domain_rating: 91 }, rows: [1] } };
  }
  return { s: pick([400, 403, 429, 500]), b: pick(ERRORS), text: true };
}

/** The keywords request body, sometimes broken or partial. */
function bodyOf(
  pick: <T>(l: ReadonlyArray<T>) => T,
  chance: (p: number) => boolean,
) {
  return {
    target: chance(0.8) ? pick(["example.co.il", "other.com"]) : undefined,
    date: chance(0.3) ? "2026-11-01" : undefined,
    date_compared: chance(0.4) ? "2026-10-01" : undefined,
    limit: chance(0.3) ? pick([10, 0, 200]) : undefined,
    country: chance(0.3) ? pick(["us", ""]) : undefined,
  };
}

/** One request and the world it meets. */
function scenario(seed: number): AuthScenario {
  const random = seededRandom(seed * 2654435761);
  const pick = <T>(l: ReadonlyArray<T>): T =>
    l[Math.floor(random() * l.length)];
  const chance = (p: number) => random() < p;
  const integration = chance(0.6)
    ? { id: "int-1", tenant_id: TENANT, is_active: chance(0.7), settings: {} }
    : null;
  const data: Record<string, unknown> = {
    "GET user_active_tenant": chance(0.85) ? [{ tenant_id: TENANT }] : [],
    "GET tenant_integrations": integration ? [integration] : [],
  };
  return {
    name: `seed-${seed}`,
    options: chance(0.03),
    action: pick(ACTIONS),
    env: {
      SUPABASE_URL: "http://sb.test",
      SUPABASE_SERVICE_ROLE_KEY: "svc-key",
      SUPABASE_ANON_KEY: "anon-key",
      AHREFS_API_KEY: chance(0.93) ? "ahrefs-key" : null,
    },
    auth: pick(["Bearer user-ok", "Bearer user-ok", "Bearer bad", undefined]),
    rawBody: chance(0.05) ? "{not json" : undefined,
    body: bodyOf(pick, chance),
    data,
    fail: chance(0.1)
      ? [pick(["GET user_active_tenant", "GET tenant_integrations"])]
      : chance(0.1)
        ? [pick(["PATCH tenant_integrations", "POST tenant_integrations"])]
        : [],
    ahrefs: ahrefsOf(pick, chance(0.6)),
  };
}

/** `count` scenarios, each from its own seed. */
export function scenarios(count: number): Array<AuthScenario> {
  return Array.from({ length: count }, (_, seed) => scenario(seed));
}
