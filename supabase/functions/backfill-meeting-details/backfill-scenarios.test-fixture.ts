// Seeded worlds for the backfill-meeting-details characterization test: the
// caller, the body, the summarized recordings and the model's answers. The
// tenant always has an OpenRouter key, so no other model is called.
import { pick, rng } from "../_shared/testing/seeded.ts";
import {
  type Call,
  rest,
  type Route,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const SERVICE_JWT = `h.${btoa('{"role":"service_role"}').replace(/=+$/, "")}.s`;

function body(rnd: () => number): string {
  if (rnd() < 0.04) {
    return "not json";
  }
  const out: Record<string, unknown> = {};
  if (rnd() < 0.92) {
    out.tenant_id = rnd() < 0.9 ? "t1" : pick(rnd, ["", 5]);
  }
  if (rnd() < 0.6) {
    out.dry_run = pick(rnd, [false, false, true, "false"]);
  }
  if (rnd() < 0.4) {
    out.limit = pick(rnd, [0, 3, 80, "x", -2]);
  }
  if (rnd() < 0.4) {
    out.offset = pick(rnd, [0, 10, -5, "y"]);
  }
  return JSON.stringify(out);
}

function recordings(rnd: () => number): Array<Record<string, unknown>> {
  return Array.from({ length: Math.floor(rnd() * 6) }, (_, i) => ({
    id: `rec${i}`,
    meeting_id: pick(rnd, [`m${i}`, `m${i % 2}`, null]),
    meeting_topic: pick(rnd, [
      "Zoom meeting",
      "פגישת זום",
      "Acme review",
      null,
    ]),
    summary_md: pick(rnd, ["## סיכום\nדיברנו על Acme", "", "סיכום קצר"]),
    client_id: pick(rnd, [null, "c1"]),
    topic_set_manually: rnd() < 0.2,
  }));
}

/** The seeded request and network for one run. */
export function world(seed: number) {
  const rnd = rng(seed * 7919 + 17);
  const method = pick(rnd, [...Array(12).fill("POST"), "OPTIONS", "GET"]);
  const auth = pick(rnd, [
    "Bearer user-token",
    "Bearer user-token",
    "Bearer service-key",
    `Bearer ${SERVICE_JWT}`,
    null,
  ]);
  const headers = new Headers({ "Content-Type": "application/json" });
  if (auth) {
    headers.set("Authorization", auth);
  }
  const request = new Request("https://fn.test/backfill-meeting-details", {
    method,
    headers,
    body: method === "POST" ? body(rnd) : undefined,
  });
  const user = rnd() < 0.1 ? new Status(401, {}) : { id: "u1" };
  const superAdmin = rnd() < 0.2;
  const owner = pick<unknown>(rnd, [
    [{ role: "owner" }],
    [],
    new Status(500, { message: "x" }),
  ]);
  const rows =
    rnd() < 0.07 ? new Status(500, { message: "db down" }) : recordings(rnd);
  const model = pick<unknown>(rnd, [
    {
      choices: [
        { message: { content: '{"title":"Acme — סטטוס","client_id":"c1"}' } },
      ],
    },
    {
      choices: [{ message: { content: '{"title":"פנימי","client_id":null}' } }],
    },
    { choices: [{ message: { content: "no json" } }] },
    new Status(429, "rate limited"),
  ]);
  const writeFails = rnd() < 0.15;
  const routes: Array<Route> = [
    (call: Call) => (call.url.includes("/auth/v1/user") ? user : undefined),
    rest("POST", "rpc/is_super_admin", superAdmin),
    rest("GET", "user_roles", owner),
    rest("GET", "carmen_brain_connections", [{ id: "conn-1" }]),
    rest("POST", "rpc/carmen_brain_secret_get", "or-key"),
    rest("GET", "zoom_recordings", (call: Call) =>
      call.url.includes("summary_md=not.is.null")
        ? rows
        : Array.isArray(rows)
          ? rows.filter((r) => call.url.includes(`id=eq.${r.id}`))
          : [],
    ),
    rest("GET", "clients", [
      { id: "c1", name: "Acme" },
      { id: "c2", name: "Beta" },
    ]),
    rest("PATCH", "zoom_recordings", () =>
      writeFails ? new Status(500, { message: "write failed" }) : [],
    ),
    (call: Call) => (call.url.includes("openrouter.ai") ? model : undefined),
  ];
  return { request, routes };
}
