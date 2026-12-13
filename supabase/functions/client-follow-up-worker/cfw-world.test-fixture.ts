// Seeded calls and worlds for the client-follow-up-worker characterization
// test: the request, the moment, client rows, teams, managers, claims and
// trigger-automation's answers.
import { pick, rng } from "../_shared/testing/seeded.ts";
import {
  type Call,
  rest,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import {
  clientRow,
  managedRows,
  profileRows,
  roleRows,
  teamRows,
} from "./cfw-rows.test-fixture.ts";

/** A weekday morning, an hour before 08:30 Israel, Shabbat noon (UTC). */
const MOMENTS = [
  "2026-12-10T10:00:00Z",
  "2026-12-10T10:00:00Z",
  "2026-12-10T05:30:00Z",
  "2026-12-12T12:00:00Z",
];

export type Scenario = { request: Request; routes: Array<Route>; now: number };

/** A stable number for one call of one seed, whatever order calls come in. */
function hashOf(seed: number, call: Call): number {
  const text = `${seed}|${call.method}|${call.url}|${JSON.stringify(call.body)}`;
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

/** One seeded call of the worker and the world it meets. */
export function scenario(seed: number): Scenario {
  const r = rng(seed * 7919 + 13);
  const method = r() < 0.04 ? pick(r, ["OPTIONS", "GET"]) : "POST";
  const body = pick(r, [
    "{}",
    "{}",
    "",
    JSON.stringify({ client_id: `client-${seed}-0` }),
    "{not json",
  ]);
  const request = new Request("http://fn.test/client-follow-up-worker", {
    method,
    headers: { "Content-Type": "application/json" },
    body: method === "POST" ? body : undefined,
  });
  return { request, routes: world(r, seed), now: Date.parse(pick(r, MOMENTS)) };
}

/** Answers seeded by the call itself, so parallel reads need no order. */
function by(seed: number, salt: number, make: (r: () => number) => unknown) {
  return (call: Call) => make(rng(hashOf(seed, call) + salt));
}

function world(r: () => number, seed: number): Array<Route> {
  const pool = Array.from({ length: pick(r, [0, 1, 2, 3]) }, (_, n) =>
    clientRow(r, seed, n),
  );
  const fail = r() < 0.08 ? pick(r, ["clients", "client_team", "roles"]) : "";
  const trigger = [
    { sent: true },
    { sent: true },
    { handled: true, sent: false, reason: "no channel" },
    { handled: true, sent: false },
    { handled: true },
    { success: true, results: [{ success: true }] },
    { success: true, results: [{}] },
    { success: true, results: "none" },
    {},
    new Status(500, { error: "boom" }),
    new Status(202, { handled: true, sent: false, reason: "held" }),
  ];
  const failed = new Status(500, { message: "read failed" });
  return [
    rest("GET", "clients", (call: Call) => {
      if (call.url.includes("id=eq.")) {
        return pool.length ? [pool[0]] : [];
      }
      if (fail === "clients" && hashOf(seed, call) % 2) {
        return failed;
      }
      return pool.filter((_, i) => (hashOf(seed, call) >> i) & 1);
    }),
    rest("PATCH", "clients", (call: Call) => {
      const h = hashOf(seed, call) % 100;
      if (!new URL(call.url).searchParams.has("select")) {
        return [];
      }
      return h < 5
        ? new Status(500, { message: "claim failed" })
        : h < 80
          ? [{ id: "c" }]
          : [];
    }),
    rest(
      "GET",
      "client_team",
      by(seed, 1, (q) =>
        fail === "client_team" && q() < 0.5 ? failed : teamRows(q),
      ),
    ),
    rest("GET", "user_roles", (call: Call) => {
      const q = rng(hashOf(seed, call) + 2);
      if (fail === "roles" && q() < 0.5) {
        return failed;
      }
      return roleRows(q, call.url.includes("team_manager"));
    }),
    rest("GET", "user_managed_agencies", by(seed, 3, managedRows)),
    rest("GET", "profiles", by(seed, 4, profileRows)),
    (call: Call) =>
      call.url.includes("/functions/v1/trigger-automation")
        ? pick(rng(hashOf(seed, call) + 7), trigger)
        : undefined,
  ];
}
