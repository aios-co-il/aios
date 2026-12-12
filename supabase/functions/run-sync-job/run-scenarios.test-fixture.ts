// Seeded run-sync-job requests and worlds: the caller (service key, another
// token, none), the job's state and settings, the ManyChat integration and a
// handful of leads with Israeli, international and odd phone numbers.
import type { Route } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { pick, rng } from "../_shared/testing/seeded.ts";
import { manychatRoutes } from "./manychat-routes.test-fixture.ts";
import { dbRoutes, type Lead, type World } from "./sync-world.test-fixture.ts";

export const NOW = Date.UTC(2026, 11, 12, 3, 0, 0);

const TENANT = "11111111-1111-4111-8111-111111111111";

type Rnd = () => number;

export type Scenario = { request: Request; routes: Array<Route> };

const PHONES = [
  "050-1234567",
  "+972 52 765 4321",
  "972541112233",
  "+1 415 555 0123",
  "0044 20 7946 0958",
  "4915112345678",
  "4420794609",
  "123",
  "",
  null,
];

function lead(rnd: Rnd, i: number): Lead {
  return {
    id: `lead-${i}`,
    contact_name: pick(rnd, ["Dana Levi", "Single", "Avi Ben David", "", null]),
    phone: pick(rnd, PHONES),
    email: pick(rnd, ["dana@example.test", null]),
    company_name: pick(rnd, ["Acme", null]),
    manychat_subscriber_id: null,
  };
}

function job(rnd: Rnd): Record<string, unknown> | null {
  if (rnd() < 0.05) {
    return null;
  }
  const ago = pick(rnd, [10_000, 120_000, null]);
  return {
    id: "job-1",
    tenant_id: TENANT,
    status: pick(rnd, [
      "pending",
      "pending",
      "running",
      "running",
      "stopped",
      "completed",
      "failed",
    ]),
    updated_at: ago === null ? null : new Date(NOW - ago).toISOString(),
    settings: pick(rnd, [
      {},
      { tagId: 123, delayMs: 5 },
      { batchSize: 2 },
      { batchSize: 0 },
      null,
    ]),
    progress: pick(rnd, [
      null,
      { processed: 3, failed: 1, conflicts: 1, total: 9, results: [] },
      {
        total: 60,
        results: Array.from({ length: 50 }, (_, i) => ({ leadId: `old-${i}` })),
      },
      { results: Array.from({ length: 49 }, (_, i) => ({ leadId: `o-${i}` })) },
    ]),
  };
}

function world(rnd: Rnd): World {
  const count = Math.floor(rnd() * 6);
  return {
    job: job(rnd),
    statusReads: Array.from({ length: 8 }, () =>
      rnd() < 0.06 ? pick(rnd, ["stopped", "failed"]) : "running",
    ),
    integration: pick(rnd, [
      { api_key: "mc-key", is_active: true, settings: {} },
      { api_key: "mc-key", is_active: true, settings: {} },
      { api_key: "mc-key", is_active: false, settings: {} },
      { api_key: null, is_active: true, settings: {} },
      null,
    ]),
    fieldSettings: pick(rnd, [{ phone_number_field_id: 77 }, {}, null]),
    leads: Array.from({ length: count }, (_, i) => lead(rnd, i)),
  };
}

/** The request and the network for one seed. */
export function scenario(seed: number): Scenario {
  const rnd = rng(seed);
  for (let i = 0; i < 5; i++) {
    rnd();
  }
  if (rnd() < 0.03) {
    return {
      request: new Request("http://edge.test/run-sync-job", {
        method: "OPTIONS",
      }),
      routes: [],
    };
  }
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  const auth = rnd();
  if (auth > 0.1) {
    headers.authorization =
      auth < 0.5 ? "Bearer service-key" : "Bearer some-user-jwt";
  }
  const body = pick(rnd, [
    '{"jobId":"job-1"}',
    '{"jobId":"job-1"}',
    '{"jobId":"job-1"}',
    "{}",
    "{nope",
  ]);
  return {
    request: new Request("http://edge.test/run-sync-job", {
      method: "POST",
      headers,
      body,
    }),
    routes: [...dbRoutes(world(rnd)), ...manychatRoutes(rnd)],
  };
}
