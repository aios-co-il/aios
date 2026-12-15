// Harness for the send-meta-whatsapp-message characterization tests: one
// request through the deployed handler on a recorded network.
import { loadServedHandler } from "../_shared/client-send/served-handler.ts";
import {
  external,
  recordNetwork,
  rest,
  type Call,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

export const TENANT = "11111111-1111-4111-8111-111111111111";
export const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";
export const USER = "33333333-3333-4333-8333-333333333333";
export const OWNER = "44444444-4444-4444-8444-444444444444";
export const CLIENT = "55555555-5555-4555-8555-555555555555";
export const LEAD = "66666666-6666-4666-8666-666666666666";
export const SERVICE_KEY = "service-role-key";

export type Run = { status: number; body: unknown; calls: Array<Call> };

Deno.env.set("SUPABASE_URL", "http://db.test");
Deno.env.set("SUPABASE_ANON_KEY", "anon-key");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", SERVICE_KEY);

const handler = await loadServedHandler(new URL("./index.ts", import.meta.url));

/** The signed-in user. */
export const SIGNED_IN: Route = external("/auth/v1/user", {
  id: USER,
  aud: "authenticated",
});

/** A client or lead row of `tenant` with a phone. */
export function contactRow(
  table: "clients" | "leads",
  tenant: string | null = TENANT,
  phone: string | null = "050-7654321",
): Route {
  return rest("GET", table, [{ tenant_id: tenant, phone }]);
}

/** The user is a member of the tenant. */
export const MEMBER: Route = rest("GET", "tenant_users", [{ user_id: USER }]);

/** Whether the user is a super admin. */
export function superAdmin(value: boolean): Route {
  return rest("POST", "rpc/is_super_admin", value);
}

/** The resolver sees a staff number. */
export const STAFF_RECIPIENT: Route = rest(
  "POST",
  "rpc/resolve_send_recipient",
  [
    {
      recipient_kind: "staff",
      client_ids: [],
      lead_id: null,
      group_id: null,
      ambiguous: false,
      sender_staff: false,
    },
  ],
);

/** The tenant's Meta line, owned by the user unless overridden. */
export function metaLine(overrides: Record<string, unknown> = {}): Route {
  return rest("GET", "tenant_integrations", [
    {
      id: "line-1",
      tenant_id: TENANT,
      user_id: USER,
      connection_visibility: "private",
      instance_id: null,
      settings: {
        phone_number_id: "pn-1",
        graph_version: "v99.0",
        waba_id: "waba-1",
      },
      ...overrides,
    },
  ]);
}

/** The line's Graph token. */
export const TOKEN: Route = rest("GET", "meta_whatsapp_tokens", [
  { access_token: "meta-token" },
]);

/** Graph accepts the message. */
export const GRAPH_OK: Route = external("/pn-1/messages", {
  messages: [{ id: "wamid.1" }],
});

/** Every route a user's text send to a phone needs, after `extra`. */
export function userSend(...extra: Array<Route>): Array<Route> {
  return [
    ...extra,
    SIGNED_IN,
    MEMBER,
    superAdmin(false),
    STAFF_RECIPIENT,
    metaLine(),
    TOKEN,
    GRAPH_OK,
  ];
}

/** Sends one request on the recorded network. */
export async function send(
  routes: Array<Route>,
  init: { body?: unknown; method?: string; auth?: string | null } = {},
): Promise<Run> {
  const network = recordNetwork(routes);
  const headers = new Headers({ "Content-Type": "application/json" });
  const auth = init.auth === undefined ? "Bearer user-jwt" : init.auth;
  if (auth !== null) {
    headers.set("Authorization", auth);
  }
  const method = init.method ?? "POST";
  try {
    const res = await handler(
      new Request("http://fn.test/send-meta-whatsapp-message", {
        method,
        headers,
        body:
          method === "OPTIONS" || method === "GET"
            ? undefined
            : typeof init.body === "string"
              ? init.body
              : JSON.stringify(
                  init.body ?? {
                    tenantId: TENANT,
                    phoneNumber: "050-1234567",
                    message: "שלום",
                  },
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
