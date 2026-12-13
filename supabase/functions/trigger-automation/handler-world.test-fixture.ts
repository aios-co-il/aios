// The world behind the trigger-automation handler characterization: PostgREST,
// auth, other edge functions and provider APIs, answered from the scenario.
// Answers depend on the call itself, never on call order, so concurrent
// automations get the same answers whatever order their calls interleave in.
import {
  type Call,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import type { Scenario } from "./handler-scenarios.test-fixture.ts";
import { restRows } from "./handler-rows.test-fixture.ts";

import { choose } from "./handler-rows.test-fixture.ts";

function restWrite(s: Scenario, table: string, call: Call): unknown {
  if (choose(s, call, 10) === 0) {
    return new Status(400, {
      code: "23514",
      message: `${table} write refused`,
    });
  }
  const row = Array.isArray(call.body) ? call.body[0] : call.body;
  return [{ id: `${table}-new`, ...(row as Record<string, unknown>) }];
}

function rpc(s: Scenario, name: string, call: Call): unknown {
  if (name === "user_is_tenant_member") {
    return s.auth === "member";
  }
  if (name === "is_super_admin") {
    return s.auth === "admin";
  }
  return choose(s, call, 3) ? { ok: true } : null;
}

function edgeFunction(s: Scenario, name: string, call: Call): unknown {
  const pick = choose(s, call, 5);
  if (pick === 0) {
    return new Status(500, { error: `${name} failed` });
  }
  if (name === "run-ai-agent") {
    return pick === 1
      ? { success: false, error: "no answer" }
      : pick === 2
        ? { success: true, output: "" }
        : { success: true, output: `תשובה ${pick}` };
  }
  return { success: pick !== 1, message_sent: pick > 2, id: `${name}-${pick}` };
}

/** Routes for one scenario. */
export function worldRoutes(s: Scenario): Array<Route> {
  return [
    (call) => {
      const url = new URL(call.url);
      if (url.pathname === "/auth/v1/user") {
        return s.auth === "anon" || s.auth === "none"
          ? new Status(401, { msg: "bad jwt" })
          : { id: s.auth === "outsider" ? "user-9" : "user-1" };
      }
      if (url.pathname.startsWith("/rest/v1/rpc/")) {
        return rpc(s, url.pathname.slice("/rest/v1/rpc/".length), call);
      }
      if (url.pathname.startsWith("/rest/v1/")) {
        const table = url.pathname.slice("/rest/v1/".length);
        return call.method === "GET" || call.method === "HEAD"
          ? restRows(s, table, call)
          : restWrite(s, table, call);
      }
      if (url.pathname.startsWith("/functions/v1/")) {
        return edgeFunction(
          s,
          url.pathname.slice("/functions/v1/".length),
          call,
        );
      }
      return choose(s, call, 4)
        ? { ok: true, id: "ext-1", result: { message_id: 5 } }
        : new Status(502, { error: "provider down" });
    },
  ];
}
