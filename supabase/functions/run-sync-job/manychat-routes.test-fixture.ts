// ManyChat as run-sync-job meets it: each call's answer is drawn from the
// seed in call order (found, not found, rate limited, not JSON, broken JSON,
// "already exists", a network failure), plus the self-invocation of the
// next batch.
import {
  Status,
  type Call,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { pick } from "../_shared/testing/seeded.ts";

type Rnd = () => number;

/** Routes for api.manychat.com and the next run's self-invocation. */
export function manychatRoutes(rnd: Rnd): Array<Route> {
  return [
    (call: Call) =>
      call.url.includes("/functions/v1/run-sync-job")
        ? { success: true }
        : undefined,
    (call: Call) =>
      call.url.includes("api.manychat.com") ? manychat(rnd, call) : undefined,
  ];
}

function manychat(rnd: Rnd, call: Call): unknown {
  const roll = rnd();
  if (roll < 0.06) {
    return new Status(429, { status: "error", message: "Too many" });
  }
  if (roll < 0.09) {
    return new Response("<html>gateway</html>", {
      status: 502,
      headers: { "content-type": "text/html" },
    });
  }
  if (roll < 0.11) {
    return new Response("{broken", {
      headers: { "content-type": "application/json" },
    });
  }
  if (roll < 0.125) {
    throw new TypeError("connection reset");
  }
  const path = new URL(call.url).pathname;
  if (path.endsWith("/getCustomFields")) {
    return pick(rnd, [
      { status: "success", data: [{ id: 501, name: "Phone_Number" }] },
      { status: "success", data: [{ id: 502, name: "city" }] },
      { status: "error" },
    ]);
  }
  if (path.includes("/findBy")) {
    return rnd() < 0.35
      ? { status: "success", data: { id: 9000 + Math.floor(rnd() * 99) } }
      : { status: "success", data: {} };
  }
  if (path.endsWith("/createSubscriber")) {
    return pick(rnd, [
      { status: "success", data: { id: 7001 } },
      { status: "success", data: { id: "7002" } },
      { status: "error", message: "Subscriber already exists" },
      { status: "error", details: { messages: ["phone invalid"] } },
    ]);
  }
  return pick(rnd, [{ status: "success" }, { status: "error" }]);
}
