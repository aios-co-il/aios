// Harness for the broadcast-dispatch characterization tests: one cron run
// through the deployed handler on a recorded network. Waits between sends
// fire at once.
import { loadServedHandler } from "../_shared/client-send/served-handler.ts";
import {
  counted,
  recordNetwork,
  rest,
  type Call,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

export const TENANT = "11111111-1111-4111-8111-111111111111";
export const SENDER = "33333333-3333-4333-8333-333333333333";
export const LINE_ID = "88888888-8888-4888-8888-888888888888";
export const BROADCAST = "99999999-9999-4999-8999-999999999999";

export type Run = { status: number; body: unknown; calls: Array<Call> };

Deno.env.set("SUPABASE_URL", "http://db.test");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-key");
Deno.env.set("APP_URL", "https://app.test");

const handler = await loadServedHandler(new URL("./index.ts", import.meta.url));

/** A broadcast in sending, on a Green API line. */
export function broadcast(overrides: Record<string, unknown> = {}) {
  return {
    id: BROADCAST,
    tenant_id: TENANT,
    name: "Promo",
    channel: "whatsapp",
    provider: "green_api",
    integration_id: LINE_ID,
    created_by: SENDER,
    body_text: "שלום {{name}}",
    daily_cap: 300,
    line_daily_cap: null,
    throttle_min_seconds: 20,
    throttle_max_seconds: 40,
    origin: "manual",
    audience_filter: { source: "clients" },
    ...overrides,
  };
}

/** The pending queue: each claim answers the next recipient, then none. */
export function queue(...recipients: Array<Record<string, unknown>>): Route {
  let at = 0;
  return rest("POST", "rpc/claim_broadcast_recipient", () => {
    const next = recipients[at++];
    return next ? [next] : [];
  });
}

/** The line's waits, one per send; null = busy past the run's time. */
export function lineWaits(...waits: Array<number | null>): Route {
  let at = 0;
  return rest(
    "POST",
    "rpc/reserve_line_send_slot",
    () => waits[Math.min(at++, waits.length - 1)],
  );
}

/** A broadcast_recipients count whose query contains `part`: each read
 * answers the next total, the last one repeating. */
export function count(part: string, ...totals: Array<number>): Route {
  let at = 0;
  return rest(
    "HEAD",
    "broadcast_recipients",
    () => counted(totals[Math.min(at++, totals.length - 1)])(),
    (c) => c.url.includes(part),
  );
}

/** One run working `b`: pending before the sends, then after them. */
export function working(
  b: Record<string, unknown>,
  pendingBefore = 1,
  pendingAfter = 0,
): Array<Route> {
  return [
    rest("POST", "rpc/broadcast_dispatch_candidates", [b]),
    rest("GET", "tenants", [{ slug: "acme" }]),
    count("status=eq.pending", pendingBefore, pendingAfter),
    count("", 0),
    lineWaits(0),
  ];
}

/** The call without the run's time left, which differs between runs. */
function stableWait(call: Call): Call {
  if (!call.url.endsWith("/rpc/reserve_line_send_slot")) {
    return call;
  }
  const body = { ...(call.body as Record<string, unknown>) };
  delete body.p_max_wait_ms;
  return { ...call, body };
}

/** Runs one dispatch on the recorded network. */
export async function dispatch(
  routes: Array<Route> = [],
  method = "POST",
): Promise<Run> {
  const network = recordNetwork(routes);
  const wait = globalThis.setTimeout;
  Reflect.set(globalThis, "setTimeout", (callback: () => void) => {
    callback();
    return 0;
  });
  try {
    const res = await handler(
      new Request("http://fn.test/broadcast-dispatch", { method }),
    );
    const text = await res.text();
    let body: unknown = text;
    try {
      body = JSON.parse(text);
    } catch {
      // The preflight answers "ok".
    }
    return { status: res.status, body, calls: network.calls.map(stableWait) };
  } finally {
    Reflect.set(globalThis, "setTimeout", wait);
    network.restore();
  }
}
