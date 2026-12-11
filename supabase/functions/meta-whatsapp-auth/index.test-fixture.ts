// Harness for the meta-whatsapp-auth characterization tests: posts one action
// as a signed-in member and runs it through the deployed handler on a recorded
// network, with the Graph API answered by routes.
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

export type Run = { status: number; body: unknown; calls: Array<Call> };

const ENV: Record<string, string> = {
  SUPABASE_URL: "http://db.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-role-key",
  FACEBOOK_APP_ID: "app-1",
  META_APP_SECRET: "app-secret",
  META_WHATSAPP_CONFIG_ID: "config-1",
  META_GRAPH_API_VERSION: "v99.0",
};
for (const [key, value] of Object.entries(ENV)) {
  Deno.env.set(key, value);
}

const handler = await loadServedHandler(new URL("./index.ts", import.meta.url));

/** Answers a Graph API call whose path (after the version) starts with `path`. */
export function graph(
  method: string,
  path: string,
  answer: unknown | ((call: Call) => unknown),
): Route {
  return (call) => {
    const marker = "graph.facebook.com/v99.0/";
    const at = call.url.indexOf(marker);
    if (at < 0 || call.method !== method) {
      return undefined;
    }
    if (!call.url.slice(at + marker.length).startsWith(path)) {
      return undefined;
    }
    return typeof answer === "function" ? answer(call) : answer;
  };
}

/** Posts `action` for the tenant and records what the handler did. */
export async function act(
  action: string | undefined,
  fields: Record<string, unknown> = {},
  routes: Array<Route> = [],
): Promise<Run> {
  return await run(
    new Request("http://fn.test/meta-whatsapp-auth", {
      method: "POST",
      headers: { Authorization: "Bearer user-jwt" },
      body: JSON.stringify({ action, tenant_id: TENANT, ...fields }),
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

/** Runs `body` with one env var unset, then restores it. */
export async function without<T>(key: string, body: () => Promise<T>) {
  Deno.env.delete(key);
  try {
    return await body();
  } finally {
    Deno.env.set(key, ENV[key]);
  }
}

/** Routes every scenario shares: the user, a member of the tenant. */
function baseRoutes(): Array<Route> {
  return [
    external("/auth/v1/user", { id: USER, aud: "authenticated" }),
    rest("GET", "tenant_users", [{ user_id: USER }]),
    rest("POST", "rpc/is_super_admin", false),
  ];
}
