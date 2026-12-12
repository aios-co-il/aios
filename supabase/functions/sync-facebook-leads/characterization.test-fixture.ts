// Seeded scenarios for handler.characterization.test.ts: who calls, what the
// body asks for, and the world (characterization-world.test-fixture.ts) the
// sync meets.
import type { Scenario } from "./characterization-network.test-fixture.ts";
import { crmRows } from "./characterization-crm.test-fixture.ts";
import {
  graphAnswers,
  INT_OTHER,
  INT_OWN,
  integrations,
  rand,
  type Rand,
  TENANT,
} from "./characterization-world.test-fixture.ts";

export const SERVICE_KEY = "service-key";
const USERS = {
  member: "33333333-3333-4333-8333-333333333333",
  admin: "44444444-4444-4444-8444-444444444444",
  outsider: "55555555-5555-4555-8555-555555555555",
};
const ANON = "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.sig";

/** The body a caller sends. */
function bodyOf(r: Rand): Record<string, unknown> {
  const b: Record<string, unknown> = {};
  if (r.chance(0.92)) {
    b.tenant_id = TENANT;
  }
  if (r.chance(0.5)) {
    b.integration_id = r.pick([INT_OWN, INT_OTHER]);
  }
  if (r.chance(0.5)) {
    b.form_id = r.pick(["form-1", "form-2", "form-x"]);
  }
  const since = r.next();
  if (since < 0.25) {
    b.since_date = "2026-11-20T00:00:00Z";
  } else if (since < 0.5) {
    b.days = r.pick([7, 90, "x", 0]);
  }
  if (r.chance(0.2)) {
    b.preview = true;
  }
  return b;
}

/** Caller and access rows: membership, super admin and sharing answers. */
function access(r: Rand): { auth?: string; data: Record<string, unknown> } {
  const who = r.pick([
    "service",
    "member",
    "member",
    "member",
    "admin",
    "outsider",
    "anon",
    "none",
  ]);
  const auth =
    who === "service"
      ? `Bearer ${SERVICE_KEY}`
      : who === "anon"
        ? `Bearer ${ANON}`
        : who === "none"
          ? undefined
          : `Bearer ${who}`;
  const data: Record<string, unknown> = {
    "GET tenant_users:user_id|tenant_id,user_id":
      who === "member" ? [{ user_id: USERS.member }] : [],
    "POST rpc/is_super_admin": who === "admin",
    "POST rpc/tenant_can_use_integration": r.chance(0.5),
    "GET tenant_integrations:id,tenant_id|id": r.pick([
      { id: INT_OWN, tenant_id: TENANT },
      { id: INT_OTHER, tenant_id: "22222222-2222-4222-8222-222222222222" },
      null,
    ]),
    "GET tenant_integrations:id|id": r.chance(0.8) ? [{ id: INT_OWN }] : [],
  };
  return { auth, data };
}

/** Failing keys for a scenario. */
function failures(r: Rand): Array<string> {
  const keys = [
    "GET tenant_users:user_id|tenant_id,user_id",
    "GET tenant_integrations:id,tenant_id|id",
    "GET tenant_integrations:*|integration_type,is_active,tenant_id",
    "GET tenant_integrations:*|id,integration_type,is_active",
    "GET tenant_integrations:api_key|id",
    "POST leads",
    "POST lead_sales_people",
    "POST chat_contact_tags",
    "GET automation_flow_steps:id,automation_id|configuration->>facebook_form_id,step_type,tenant_id",
  ];
  return keys.filter(() => r.chance(0.06));
}

/** `count` deterministic scenarios. */
export function scenarios(count: number): Array<Scenario> {
  return Array.from({ length: count }, (_, i) => {
    const r = rand(i + 1);
    const { auth, data } = access(r);
    const ints = integrations(r, TENANT);
    data["GET tenant_integrations:*|integration_type,is_active,tenant_id"] =
      ints;
    data["GET tenant_integrations:*|id,integration_type,is_active"] = ints;
    data["GET tenant_integrations:api_key|id"] = r.chance(0.6)
      ? [{ api_key: "src-tok" }]
      : [];
    Object.assign(data, crmRows(r));
    const s: Scenario = {
      name: `s${i}`,
      auth,
      body: bodyOf(r),
      users: {
        member: USERS.member,
        admin: USERS.admin,
        outsider: USERS.outsider,
      },
      data,
      fail: failures(r),
      fb: graphAnswers(r),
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
