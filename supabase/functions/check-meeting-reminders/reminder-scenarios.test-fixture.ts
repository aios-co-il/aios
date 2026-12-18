/** Seeded worlds for the check-meeting-reminders characterization: leads, integrations and replies, as routes. */
import { pick, rng } from "../_shared/testing/seeded.ts";
import {
  type Call,
  type Route,
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

/** The moments a run may happen at, near and away from midnight. */
export const NOWS = [
  "2026-12-12T08:00:00Z",
  "2026-12-12T00:10:00Z",
  "2026-12-12T23:55:00Z",
  "2026-03-01T08:00:00Z",
];

function lead(r: () => number, n: number) {
  return {
    id: `l${n}`,
    company_name: pick(r, [null, "Acme", 'אקמה בע"מ']),
    contact_name: pick(r, [null, "", "Dana", "דנה"]),
    phone: pick(r, [null, "0501234567"]),
    tenant_id: pick(r, ["t1", "t1", "t2", null]),
    meeting_date: pick(r, [null, "2026-12-12", "2026-12-14"]),
    meeting_time: pick(r, [null, "10:00"]),
    meeting_location: pick(r, [null, "", "Zoom"]),
  };
}

function leads(r: () => number, from: number): unknown {
  const count = pick(r, [0, 1, 2, 3, 4]);
  return pick(r, [
    Array.from({ length: count }, (_, i) => lead(r, from + i)),
    Array.from({ length: count }, (_, i) => lead(r, from + i)),
    new Status(500, { message: "leads down" }),
  ]);
}

function sendRow(r: () => number, id: string) {
  return pick(r, [
    [
      {
        id,
        phone: "0501234567",
        tenant_id: "t1",
        active_chat_provider: pick(r, [null, "manus_wa", "manychat"]),
      },
    ],
    [{ id, phone: null, tenant_id: "t1", active_chat_provider: null }],
    [{ id, phone: "0501", tenant_id: null, active_chat_provider: null }],
    [],
    new Status(500, { message: "lead read failed" }),
  ]);
}

/** One seeded world: the time and the routes that answer every request. */
export function scenario(seed: number): { now: string; routes: Array<Route> } {
  const r = rng(seed * 7919 + 1);
  const now = pick(r, NOWS);
  const dayAfter = leads(r, 0);
  const sameDay = leads(r, 10);
  const owned = pick(r, [
    [],
    [{ id: "i1", integration_type: "green_api", user_id: null }],
    [
      { id: "i2", integration_type: "manus_wa", user_id: "u1" },
      { id: "i3", integration_type: "manychat" },
    ],
  ]);
  const grants = pick(r, [[], [{ integration_id: "i9" }]]);
  const shared = pick(r, [
    [],
    [{ id: "i9", integration_type: "meta_whatsapp", user_id: null }],
  ]);
  const sends = Array.from({ length: 8 }, () =>
    pick(r, [
      { ok: true },
      { ok: true },
      { error: "blocked" },
      new Status(500, {}),
      new Status(502, { error: "down" }),
    ]),
  );
  const rows: Record<string, unknown> = {};
  const updates: Record<string, unknown> = {};
  const trigger = pick(r, ["ok", "500", "text"]);
  function leadId(call: Call): string {
    return new URL(call.url).searchParams.get("id")?.replace("eq.", "") ?? "";
  }
  return {
    now,
    routes: [
      rest("GET", "leads", dayAfter, (c) => c.url.includes("meeting_set_date")),
      rest("GET", "leads", sameDay, (c) =>
        c.url.includes("meeting_reminder_same_day_sent_at"),
      ),
      rest(
        "GET",
        "leads",
        (c: Call) => (rows[leadId(c)] ??= sendRow(r, leadId(c))),
      ),
      rest(
        "PATCH",
        "leads",
        (c: Call) =>
          (updates[leadId(c)] ??= pick(r, [
            [],
            [],
            new Status(400, { message: "update failed" }),
          ])),
      ),
      rest("GET", "tenant_integrations", owned, (c) =>
        c.url.includes("tenant_id"),
      ),
      rest("GET", "tenant_integrations", shared),
      rest("GET", "integration_tenant_access", grants),
      (c: Call) =>
        c.url.includes("/functions/v1/trigger-automation")
          ? {
              ok: { ok: true },
              "500": new Status(500, { error: "x" }),
              text: new Response("not json"),
            }[trigger]
          : undefined,
      (c: Call) =>
        c.url.includes("/functions/v1/send-")
          ? (sends.shift() ?? { ok: true })
          : undefined,
    ],
  };
}
