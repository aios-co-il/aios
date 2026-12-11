// Harness for the meta-whatsapp-templates characterization tests: posts one
// action for a Meta line as a signed-in member and runs it through the
// deployed handler on a recorded network.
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
export const LINE_ID = "88888888-8888-4888-8888-888888888888";

/** A Meta line the signed-in user owns. */
export const LINE = {
  id: LINE_ID,
  tenant_id: TENANT,
  user_id: USER,
  connection_visibility: "private",
  settings: {
    waba_id: "waba-1",
    phone_number_id: "ph-1",
    graph_version: "v99.0",
  },
  is_active: true,
};

export type Run = { status: number; body: unknown; calls: Array<Call> };

Deno.env.set("SUPABASE_URL", "http://db.test");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-key");
Deno.env.set("FACEBOOK_APP_ID", "app-1");
Deno.env.set("KAPSO_API_KEY", "kapso-key");

const handler = await loadServedHandler(new URL("./index.ts", import.meta.url));

/** Posts `action` for the line and records what the handler did. */
export async function act(
  action: string | undefined,
  fields: Record<string, unknown> = {},
  routes: Array<Route> = [],
): Promise<Run> {
  return await run(
    new Request("http://fn.test/meta-whatsapp-templates", {
      method: "POST",
      headers: { Authorization: "Bearer user-jwt" },
      body: JSON.stringify({
        action,
        tenant_id: TENANT,
        integration_id: LINE_ID,
        ...fields,
      }),
    }),
    routes,
  );
}

/** Runs one request on the recorded network. */
export async function run(
  request: Request,
  routes: Array<Route> = [],
): Promise<Run> {
  const network = recordNetwork([...routes, ...baseRoutes()]);
  try {
    const res = await handler(request);
    const text = await res.text();
    let body: unknown = text;
    try {
      body = JSON.parse(text);
    } catch {
      // A preflight answers no body.
    }
    return { status: res.status, body, calls: network.calls };
  } finally {
    network.restore();
  }
}

/** The line, read by the access check. */
export function line(overrides: Record<string, unknown> = {}): Route {
  return rest("GET", "tenant_integrations", [{ ...LINE, ...overrides }]);
}

/** Routes every scenario shares: a member who owns a direct Meta line. */
function baseRoutes(): Array<Route> {
  return [
    external("/auth/v1/user", { id: USER, aud: "authenticated" }),
    rest("GET", "tenant_users", [{ user_id: USER }]),
    rest("POST", "rpc/is_super_admin", false),
    line(),
    rest("GET", "meta_whatsapp_tokens", [{ access_token: "line-token" }]),
  ];
}
