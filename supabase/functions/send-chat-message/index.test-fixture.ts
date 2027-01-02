// Harness for the send-chat-message characterization tests: one request
// through the deployed handler on a recorded network.
import { loadServedHandler } from "../_shared/client-send/served-handler.ts";
import { withUserColumnGrants } from "../_shared/testing/user-column-grants.ts";
import {
  external,
  recordNetwork,
  rest,
  type Call,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

export const TENANT = "11111111-1111-4111-8111-111111111111";
export const USER = "33333333-3333-4333-8333-333333333333";
export const CLIENT = "44444444-4444-4444-8444-444444444444";
export const LEAD = "55555555-5555-4555-8555-555555555555";
export const TEMPLATE = "66666666-6666-4666-8666-666666666666";

export type Run = { status: number; body: unknown; calls: Array<Call> };

Deno.env.set("SUPABASE_URL", "http://db.test");
Deno.env.set("SUPABASE_ANON_KEY", "anon-key");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-key");

const handler = await loadServedHandler(new URL("./index.ts", import.meta.url));

/** The signed-in user. */
export const SIGNED_IN: Route = external("/auth/v1/user", {
  id: USER,
  aud: "authenticated",
});

/** A client or lead row with a ManyChat subscriber. */
export function contactRow(table: "clients" | "leads", subscriber = "sub-1") {
  return rest("GET", table, [
    {
      id: table === "clients" ? CLIENT : LEAD,
      name: "אקמה",
      manychat_subscriber_id: subscriber,
      tenant_id: TENANT,
      agency_id: null,
    },
  ]);
}

/** The user is a member of the tenant. */
export const MEMBER: Route = rest("GET", "tenant_users", [
  { tenant_id: TENANT },
]);

/** The tenant's ManyChat key. */
export const MANYCHAT_LINE: Route = rest("GET", "tenant_integrations", [
  { api_key: "mc-key" },
]);

/** ManyChat accepts the send. */
export const MANYCHAT_OK: Route = external("api.manychat.com", {
  status: "success",
});

/** Every route a client text send needs, before `extra`. */
export function clientSend(...extra: Array<Route>): Array<Route> {
  return [
    ...extra,
    SIGNED_IN,
    contactRow("clients"),
    MEMBER,
    MANYCHAT_LINE,
    MANYCHAT_OK,
  ];
}

/** Sends one request on the recorded network. */
export async function send(
  routes: Array<Route>,
  init: { body?: unknown; method?: string; auth?: string | null } = {},
): Promise<Run> {
  const network = recordNetwork(routes);
  globalThis.fetch = withUserColumnGrants(globalThis.fetch);
  const headers = new Headers({ "Content-Type": "application/json" });
  const auth = init.auth === undefined ? "Bearer user-jwt" : init.auth;
  if (auth !== null) {
    headers.set("Authorization", auth);
  }
  const method = init.method ?? "POST";
  try {
    const res = await handler(
      new Request("http://fn.test/send-chat-message", {
        method,
        headers,
        body:
          method === "OPTIONS"
            ? undefined
            : typeof init.body === "string"
              ? init.body
              : JSON.stringify(
                  init.body ?? { clientId: CLIENT, message: "היי" },
                ),
      }),
    );
    const text = await res.text();
    let parsed: unknown = text;
    try {
      parsed = JSON.parse(text);
    } catch {
      // The preflight has no body.
    }
    return { status: res.status, body: parsed, calls: network.calls };
  } finally {
    network.restore();
  }
}
