// Seeded calls and worlds for the task-notification-worker characterization
// test: the request, the moment it runs at, task rows, creators' profiles and
// roles, claims, Shabbat holds and trigger-automation's answers.
import { pick, rng } from "../_shared/testing/seeded.ts";
import {
  type Call,
  rest,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { holdRows, taskRow } from "./tnw-tasks.test-fixture.ts";

/** A weekday morning, Shabbat noon, and a Sunday morning (UTC). */
const MOMENTS = [
  "2026-12-10T10:00:00Z",
  "2026-12-10T10:00:00Z",
  "2026-12-12T12:00:00Z",
  "2026-12-13T08:00:00Z",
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
  const r = rng(seed * 9173 + 5);
  const method = r() < 0.04 ? pick(r, ["OPTIONS", "GET"]) : "POST";
  const body = pick(r, [
    "{}",
    "{}",
    "",
    JSON.stringify({ task_id: `task-${seed}-0` }),
    "{not json",
  ]);
  const request = new Request("http://fn.test/task-notification-worker", {
    method,
    headers: { "Content-Type": "application/json" },
    body: method === "POST" ? body : undefined,
  });
  return { request, routes: world(r, seed), now: Date.parse(pick(r, MOMENTS)) };
}

function world(r: () => number, seed: number): Array<Route> {
  const pool = Array.from({ length: pick(r, [0, 1, 2, 3, 4]) }, (_, n) =>
    taskRow(r, seed, n),
  );
  const failList = r() < 0.05;
  const claim = [r(), r()];
  const trigger = [
    { sent: true },
    { handled: true, sent: false, reason: "no channel" },
    { handled: true, sent: false },
    { success: true, results: [{ success: true }] },
    { success: true, results: [{ success: false }] },
    { success: true, results: [{}] },
    { success: true, results: "none" },
    { handled: true },
    {},
    new Status(500, { error: "boom" }),
    new Status(202, { handled: true, sent: false, reason: "held" }),
  ];
  return [
    rest("GET", "tasks", (call: Call) => {
      if (call.url.includes("id=eq.")) {
        return pool.length ? [pool[0]] : [];
      }
      if (failList && hashOf(seed, call) % 3 === 0) {
        return new Status(500, { message: "list failed" });
      }
      return pool.filter((_, i) => (hashOf(seed, call) >> i) & 1);
    }),
    rest("PATCH", "tasks", (call: Call) => {
      const h = hashOf(seed, call) % 100;
      if (!new URL(call.url).searchParams.has("select")) {
        return h < 4 ? new Status(500, { message: "write failed" }) : [];
      }
      if (h < claim[0] * 12) {
        return new Status(500, { message: "claim failed" });
      }
      return h < 70 + claim[1] * 25 ? [{ id: "claimed" }] : [];
    }),
    rest("GET", "profiles", (call: Call) =>
      pick(rng(hashOf(seed, call)), [
        [],
        [{ campaigner_id: "camp-1", sales_person_id: null }],
        [{ campaigner_id: null, sales_person_id: "sales-1" }],
        [{ campaigner_id: "camp-2", sales_person_id: null }],
        [],
        [{ campaigner_id: "camp-1", sales_person_id: null }],
        [{ campaigner_id: "camp-2", sales_person_id: null }],
        [],
        [],
        [],
        new Status(500, { message: "profile failed" }),
      ]),
    ),
    rest("GET", "user_roles", (call: Call) =>
      pick(rng(hashOf(seed, call) + 1), [
        [],
        [{ role: "owner" }],
        [{ role: "campaigner" }],
        [{ role: "agency_owner" }, { role: "admin" }],
      ]),
    ),
    rest("GET", "task_notification_holds", holdRows(r, seed)),
    rest("PATCH", "task_notification_holds", (call: Call) =>
      pick(rng(hashOf(seed, call)), [[{ id: "h" }], [{ id: "h" }], []]),
    ),
    (call: Call) =>
      call.url.includes("/functions/v1/trigger-automation")
        ? pick(rng(hashOf(seed, call) + 7), trigger)
        : undefined,
  ];
}
