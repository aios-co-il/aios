// Harness for the notify-team-message characterization tests: one request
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
export const SENDER = "33333333-3333-4333-8333-333333333333";
export const MEMBER = "44444444-4444-4444-8444-444444444444";
export const OTHER = "55555555-5555-4555-8555-555555555555";
export const CHANNEL = "66666666-6666-4666-8666-666666666666";

export type Run = { status: number; body: unknown; calls: Array<Call> };

Deno.env.set("SUPABASE_URL", "http://db.test");
Deno.env.set("SUPABASE_ANON_KEY", "anon-key");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-key");
Deno.env.set("SITE_URL", "https://site.test");

const handler = await loadServedHandler(new URL("./index.ts", import.meta.url));

/** The signed-in sender. */
export const SIGNED_IN: Route = external("/auth/v1/user", {
  id: SENDER,
  aud: "authenticated",
});

/** The sender's own Green API line. */
export function senderLine(overrides: Record<string, unknown> = {}): Route {
  return rest(
    "GET",
    "tenant_integrations",
    [
      {
        id: "line-own",
        api_key: "tok-own",
        settings: { instance_id: "111" },
        ...overrides,
      },
    ],
    (c) => c.url.includes("user_id=eq."),
  );
}

/** Any of the tenant's Green API lines. */
export function tenantLine(overrides: Record<string, unknown> = {}): Route {
  return rest(
    "GET",
    "tenant_integrations",
    [
      {
        id: "line-any",
        api_key: "tok-any",
        settings: { instance_id: "222" },
        ...overrides,
      },
    ],
    (c) => !c.url.includes("user_id=eq."),
  );
}

/** Green API accepts every send. */
export const GREEN_OK: Route = external("api.green-api.com", {
  idMessage: "g-1",
});

/** The default request body. */
export function body(overrides: Record<string, unknown> = {}) {
  return {
    messageId: "msg-1",
    channelId: CHANNEL,
    tenantId: TENANT,
    messageContent: "שלום צוות",
    senderName: "דנה",
    channelName: "כללי",
    tenantSlug: "acme",
    ...overrides,
  };
}

/** Sends one request on the recorded network. */
export async function notify(
  routes: Array<Route>,
  init: { body?: unknown; method?: string; auth?: string | null } = {},
): Promise<Run> {
  const network = recordNetwork([
    ...routes,
    // The sender is a member of the channel's tenant (caller-access.ts).
    rest("GET", "tenant_users", [{ user_id: SENDER }]),
    rest("POST", "rpc/is_super_admin", false),
  ]);
  const headers = new Headers({ "Content-Type": "application/json" });
  const auth = init.auth === undefined ? "Bearer user-jwt" : init.auth;
  if (auth !== null) {
    headers.set("Authorization", auth);
  }
  const method = init.method ?? "POST";
  try {
    const res = await handler(
      new Request("http://fn.test/notify-team-message", {
        method,
        headers,
        body:
          method === "OPTIONS"
            ? undefined
            : typeof init.body === "string"
              ? init.body
              : JSON.stringify(init.body ?? body()),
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

/** Two members: one with a phone, one with only a campaigner. */
export const PROFILES = rest("GET", "profiles", [
  {
    id: MEMBER,
    full_name: "רון",
    phone: "050-1234567",
    notification_group_link: null,
    campaigner_id: null,
  },
  {
    id: OTHER,
    full_name: null,
    phone: null,
    notification_group_link: null,
    campaigner_id: "camp-1",
  },
]);

/** Channel members: settings per user. */
export function members(...rows: Array<Record<string, unknown>>): Route {
  return rest("GET", "team_channel_members", rows);
}

/** The channel's own notification group. */
export function channelGroup(link: string | null): Route {
  return rest("GET", "team_channels", [
    { tenant_id: TENANT, notification_group_link: link },
  ]);
}
