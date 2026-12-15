// Harness for the send-green-api-message characterization tests: one request
// through the deployed handler on a recorded network.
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
export const GROUP = "77777777-7777-4777-8777-777777777777";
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

/** The tenant lookup of a client, lead or group (select names tenant_id). */
export function tenantOf(
  table: "clients" | "leads" | "whatsapp_groups",
  row: Record<string, unknown>,
): Route {
  return rest(
    "GET",
    table,
    [row],
    (call) =>
      call.url.includes("select=tenant_id") ||
      call.url.includes("select=group_chat_id"),
  );
}

/** The contact check: the client or lead exists in the tenant. */
export function contactInTenant(
  table: "clients" | "leads",
  found = true,
): Route {
  return rest("GET", table, found ? [{ id: "x" }] : [], (call) =>
    call.url.includes("select=id&"),
  );
}

/** The user is a member of the tenant. */
export const MEMBER: Route = rest("GET", "tenant_users", [{ user_id: USER }]);

/** Whether the user is a super admin. */
export function superAdmin(value: boolean): Route {
  return rest("POST", "rpc/is_super_admin", value);
}

/** The resolver sees a staff number. */
export const STAFF_RECIPIENT: Route = recipient("staff", []);

/** The resolver's row for a recipient. */
export function recipient(kind: string, clients: Array<string>): Route {
  return rest("POST", "rpc/resolve_send_recipient", [
    {
      recipient_kind: kind,
      client_ids: clients,
      lead_id: null,
      group_id: null,
      ambiguous: false,
      sender_staff: false,
    },
  ]);
}

/** The user's own Green line (or the named one), overridable. */
export function greenLine(overrides: Record<string, unknown> = {}): Route {
  return rest("GET", "tenant_integrations", [
    {
      id: "line-1",
      tenant_id: TENANT,
      user_id: USER,
      api_key: "green-token",
      settings: { instance_id: "1101" },
      ...overrides,
    },
  ]);
}

/** Green API accepts the message. */
export const GREEN_OK: Route = external("api.green-api.com", {
  idMessage: "BAE5-1",
});

/** Every route a user's text send to a phone needs, after `extra`. */
export function userSend(...extra: Array<Route>): Array<Route> {
  return [
    ...extra,
    SIGNED_IN,
    MEMBER,
    superAdmin(false),
    contactInTenant("clients"),
    contactInTenant("leads"),
    STAFF_RECIPIENT,
    greenLine(),
    GREEN_OK,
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
      new Request("http://fn.test/send-green-api-message", {
        method,
        headers,
        body:
          method === "OPTIONS"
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
