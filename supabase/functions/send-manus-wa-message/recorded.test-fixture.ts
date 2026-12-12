// Harness for the send-manus-wa-message characterization tests: one request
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
Deno.env.set("WA_GATEWAY_ALLOWED_HOSTS", "gw.test");

// The send waits two seconds before its second attempt; skip the wait.
const realSetTimeout = globalThis.setTimeout;
Object.assign(globalThis, { setTimeout: shortTimeout });

const handler = await loadServedHandler(new URL("./index.ts", import.meta.url));

/** A timer that skips the retry pause. */
function shortTimeout(
  fn: () => void,
  ms?: number,
): ReturnType<typeof realSetTimeout> {
  return realSetTimeout(fn, ms === 2000 ? 0 : ms);
}

/** The signed-in user. */
export const SIGNED_IN: Route = external("/auth/v1/user", {
  id: USER,
  aud: "authenticated",
});

/** The tenant lookup of a client, lead or group. */
export function tenantOf(
  table: "clients" | "leads" | "whatsapp_groups" | "user_active_tenant",
  row: Record<string, unknown>,
): Route {
  return rest("GET", table, [row]);
}

/** The user is a member of the tenant. */
export const MEMBER: Route = rest("GET", "tenant_users", [
  { user_id: USER, tenant_id: TENANT },
]);

/** Whether the user is a super admin. */
export function superAdmin(value: boolean): Route {
  return rest("POST", "rpc/is_super_admin", value);
}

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

/** The resolver sees a staff number. */
export const STAFF_RECIPIENT: Route = recipient("staff", []);

/** The user's own Manus line (or the named one), overridable. */
export function manusLine(overrides: Record<string, unknown> = {}): Route {
  return rest("GET", "tenant_integrations", [
    {
      id: "line-1",
      tenant_id: TENANT,
      user_id: USER,
      integration_type: "manus_wa",
      is_active: true,
      api_key: "manus-key",
      settings: { instance_id: "inst-1" },
      ...overrides,
    },
  ]);
}

/** The gateway accepts the message. */
export const GATEWAY_OK: Route = external("/api/v1/instances/", {
  success: true,
  messageId: "wamid-1",
});

/** Every route a user's text send to a phone needs, after `extra`. */
export function userSend(...extra: Array<Route>): Array<Route> {
  return [
    ...extra,
    SIGNED_IN,
    MEMBER,
    superAdmin(false),
    STAFF_RECIPIENT,
    manusLine(),
    GATEWAY_OK,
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
      new Request("http://fn.test/send-manus-wa-message", {
        method,
        headers,
        body: method === "OPTIONS" ? undefined : bodyText(init.body),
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

/** The request body: a string as is, an object as JSON, or a default send. */
function bodyText(body: unknown): string {
  if (typeof body === "string") {
    return body;
  }
  return JSON.stringify(
    body ?? { tenantId: TENANT, phoneNumber: "050-1234567", message: "שלום" },
  );
}
