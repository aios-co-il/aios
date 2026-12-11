// Harness for the meta-whatsapp-warm characterization tests: posts one action
// as a signed-in user and runs it through the deployed handler on a recorded
// network. Waits between sends are skipped and the random spacing is fixed.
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
export const CAMPAIGN = "99999999-9999-4999-8999-999999999999";

/** A meta_whatsapp line the signed-in user owns. */
export const LINE = {
  id: LINE_ID,
  tenant_id: TENANT,
  user_id: USER,
  connection_visibility: "private",
  settings: { waba_id: "waba-1", graph_version: "v21.0" },
  is_active: true,
  display_name: "Leads line",
};

export type Run = { status: number; body: unknown; calls: Array<Call> };

Deno.env.set("SUPABASE_URL", "http://db.test");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-key");

const handler = await loadServedHandler(new URL("./index.ts", import.meta.url));

/** Posts `action` for the tenant's line and records what the handler did. */
export async function act(
  action: string,
  fields: Record<string, unknown> = {},
  routes: Array<Route> = [],
): Promise<Run> {
  return await run(
    new Request("http://fn.test/meta-whatsapp-warm", {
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

/** Runs one request on the recorded network, with instant send spacing. */
export async function run(
  request: Request,
  routes: Array<Route> = [],
): Promise<Run> {
  const network = recordNetwork([...routes, ...baseRoutes()]);
  const { setTimeout: wait, Math: math } = globalThis;
  const random = math.random;
  // Each send's spacing wait fires at once.
  Reflect.set(globalThis, "setTimeout", (callback: () => void) => {
    callback();
    return 0;
  });
  math.random = () => 0.5;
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
    Reflect.set(globalThis, "setTimeout", wait);
    math.random = random;
    network.restore();
  }
}

/** The line, read by the authorization step. */
export function line(overrides: Record<string, unknown> = {}): Route {
  return rest("GET", "tenant_integrations", [{ ...LINE, ...overrides }]);
}

/** Routes every scenario shares: the user, a member of the tenant. */
function baseRoutes(): Array<Route> {
  return [
    external("/auth/v1/user", { id: USER, aud: "authenticated" }),
    rest("GET", "tenant_users", [{ user_id: USER, role: "admin" }]),
    rest("POST", "rpc/is_super_admin", false),
    line(),
  ];
}
