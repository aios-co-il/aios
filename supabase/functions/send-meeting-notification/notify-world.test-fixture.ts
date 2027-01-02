// Seeded calls and worlds for the send-meeting-notification characterization
// test: callers, bodies, the tenant's ManyChat integration and its custom
// field settings, subscriber ids, and ManyChat's answers.
import { pick, rng } from "../_shared/testing/seeded.ts";
import {
  type Call,
  rest,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const USER = "33333333-3333-4333-8333-333333333333";

export type Scenario = { request: Request; routes: Array<Route> };

function body(r: () => number, seed: number): Record<string, unknown> {
  return {
    tenantId: pick(r, [undefined, TENANT, TENANT]),
    leadId: pick(r, [undefined, `lead-${seed}`]),
    clientId: pick(r, [undefined, `client-${seed}`]),
    contactName: pick(r, [undefined, "Dana"]),
    meetingDate: pick(r, [undefined, "2026-12-14"]),
    meetingTime: pick(r, [undefined, "10:30"]),
    meetingLocation: pick(r, [undefined, "Zoom", ""]),
  };
}

/** One seeded call of the function and the world it meets. */
export function scenario(seed: number): Scenario {
  const r = rng(seed * 5153 + 29);
  const method = r() < 0.04 ? "OPTIONS" : "POST";
  const auth = pick(r, ["Bearer user-jwt", "Bearer user-jwt", undefined]);
  const raw = r() < 0.04 ? "{broken" : JSON.stringify(body(r, seed));
  const request = new Request("http://fn.test/send-meeting-notification", {
    method,
    headers: auth ? { Authorization: auth } : {},
    body: method === "POST" ? raw : undefined,
  });
  return { request, routes: world(r) };
}

function settings(r: () => number): unknown {
  return pick(r, [
    null,
    {},
    { meeting_trigger_name: "content2026" },
    {
      meeting_custom_fields: {
        meeting_date: "11",
        meeting_time: pick(r, ["12", undefined]),
        meeting_location: "13x",
        contact_name: pick(r, ["14", undefined]),
      },
      meeting_trigger_name: pick(r, [undefined, "flow_ns_1"]),
    },
  ]);
}

function world(r: () => number): Array<Route> {
  const fieldOk = r() < 0.8;
  return [
    (call: Call) =>
      call.url.includes("/auth/v1/user")
        ? pick(r, [
            { id: USER, aud: "authenticated" },
            { id: USER, aud: "authenticated" },
            new Status(401, { message: "bad jwt" }),
          ])
        : undefined,
    // The caller is a member: tenant-gate.test.ts covers the others.
    rest("GET", "tenant_users", [{ user_id: USER }]),
    rest(
      "GET",
      "tenant_integrations",
      pick(r, [
        [],
        [{ api_key: "mc-key", is_active: true, settings: settings(r) }],
        [{ api_key: "mc-key", is_active: true, settings: settings(r) }],
        [{ api_key: "mc-key", is_active: true, settings: settings(r) }],
        [{ api_key: "", is_active: true, settings: null }],
        [{ api_key: "mc-key", is_active: false, settings: null }],
        new Status(500, { message: "read failed" }),
      ]),
    ),
    rest(
      "GET",
      "leads",
      pick(r, [
        [],
        [{ manychat_subscriber_id: "sub-l" }],
        [{ manychat_subscriber_id: null }],
      ]),
    ),
    rest(
      "GET",
      "clients",
      pick(r, [[], [{ manychat_subscriber_id: "sub-c" }]]),
    ),
    (call: Call) =>
      call.url.includes("setCustomField")
        ? fieldOk
          ? { status: "success" }
          : new Status(400, { message: "bad field" })
        : undefined,
    (call: Call) =>
      call.url.includes("sending/sendFlow")
        ? pick(r, [
            { status: "success" },
            new Status(400, { message: "no flow" }),
          ])
        : undefined,
    (call: Call) =>
      call.url.includes("subscriber/triggerFlow")
        ? pick(r, [{ status: "success" }, new Status(404, { message: "nope" })])
        : undefined,
  ];
}
