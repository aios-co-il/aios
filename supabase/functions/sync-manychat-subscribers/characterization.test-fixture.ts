// Seeded scenarios for handler.characterization.test.ts: caller, tenant,
// agencies, clients, the ManyChat payloads in chat messages, and leads.
import type { Scenario } from "./characterization-network.test-fixture.ts";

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
const USER = "33333333-3333-4333-8333-333333333333";
const PHONES = [
  "050-123-4567",
  "+972 50 123 4567",
  "0501234567",
  "972521112222",
  "052 111 2222",
  "03-555-1234",
  "",
  "12",
];

/** A chat message's raw ManyChat payload. */
function payload(r: Rand): unknown {
  const phone = r.pick([...PHONES, "{{phone}}", undefined]);
  return r.pick([
    null,
    {
      subscriber: {
        id: r.pick(["sub-1", "972501234567", "0521112222"]),
        phone,
      },
    },
    { subscriber_id: r.pick(["sub-2", "sub-3"]), phone },
    { subscriberId: "sub-4", contact: { phone } },
    { subscriber: { id: "972521112222" }, phone: "{{x}}" },
    { subscriber: { id: 42 }, phone: 5 },
  ]);
}

/** The world's rows and failures. */
function world(r: Rand) {
  const clients = Array.from({ length: r.pick([0, 1, 2, 3, 4]) }, (_, i) => ({
    id: `c${i}`,
    phone: r.chance(0.85) ? r.pick(PHONES) : null,
    manychat_subscriber_id: r.chance(0.25) ? "old-sub" : null,
    tenant_id: TENANT,
    agency_id: "ag-1",
    name: `Client ${i}`,
  }));
  const data: Record<string, unknown> = {
    "GET tenant_users": r.chance(0.85) ? [{ tenant_id: TENANT }] : [],
    "POST rpc/get_user_tenant_id": r.chance(0.85) ? TENANT : null,
    "GET agencies": r.pick([
      [],
      [{ id: "ag-1" }],
      [{ id: "ag-1" }, { id: "ag-2" }],
    ]),
    "GET agency_tenant_access": r.pick([[], [{ agency_id: "ag-9" }]]),
    "GET clients": clients,
    "GET chat_messages": Array.from(
      { length: r.pick([0, 1, 3, 6]) },
      (_, i) => ({
        id: `m${i}`,
        client_id: null,
        raw_provider_data: payload(r),
        tenant_id: TENANT,
      }),
    ),
    "GET leads:or": r.chance(0.4)
      ? [{ id: "l-x", phone: "x", tenant_id: TENANT }]
      : [],
    "GET leads": Array.from({ length: r.pick([0, 1, 2, 3]) }, (_, i) => ({
      id: `l${i}`,
      company_name: `Lead ${i}`,
      phone: r.chance(0.85) ? r.pick(PHONES) : null,
      tenant_id: TENANT,
    })),
  };
  const fail = [
    "GET tenant_users",
    "POST rpc/get_user_tenant_id",
    "GET agencies",
    "GET agency_tenant_access",
    "GET clients",
    "GET chat_messages",
    "GET leads",
  ].filter(() => r.chance(0.04));
  const failUpdates = ["c0", "c1", "l0", "l1"].filter(() => r.chance(0.15));
  return { data, fail, failUpdates };
}

/** `count` deterministic scenarios. */
export function scenarios(count: number): Array<Scenario> {
  return Array.from({ length: count }, (_, i) => {
    const r = rand(i + 1);
    const s: Scenario = {
      name: `s${i}`,
      auth: r.pick([undefined, "Bearer bad", ...Array(6).fill("Bearer good")]),
      body: r.pick([{}, { tenantId: TENANT }, { tenantId: TENANT }]),
      users: { good: USER },
      ...world(r),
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
