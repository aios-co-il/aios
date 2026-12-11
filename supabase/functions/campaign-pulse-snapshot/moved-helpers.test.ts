import { assertEquals } from "jsr:@std/assert@1";

import { queuePulseWhatsApp } from "./delivery/queue-whatsapp.ts";
import { loadTeamManagerDeliveryPlans } from "./delivery/team-managers.ts";
import { getMetaToken } from "./meta-token.ts";
import { bearerAuthorized } from "./request/auth.ts";
import { runDailyClientRetention } from "./retention.ts";

type Row = Record<string, unknown>;

/** A query builder over fixed rows that applies eq/in and records each query. */
function fakeDb(tables: Record<string, Array<Row>>, rpc?: (a: Row) => Row) {
  const log: Array<string> = [];
  function from(table: string) {
    const filters: Array<(r: Row) => boolean> = [];
    const parts: Array<string> = [table];
    const q = {
      select: (cols: string) => (parts.push(`select(${cols})`), q),
      eq: (c: string, v: unknown) => (
        parts.push(`eq(${c},${v})`),
        filters.push((r) => r[c] === v),
        q
      ),
      in: (c: string, v: Array<unknown>) => (
        parts.push(`in(${c},${v})`),
        filters.push((r) => v.includes(r[c])),
        q
      ),
      limit: (n: number) => (parts.push(`limit(${n})`), q),
      rows: () =>
        (tables[table] || []).filter((r) => filters.every((f) => f(r))),
      maybeSingle: () => (
        log.push(parts.join(".")),
        Promise.resolve({ data: q.rows()[0] ?? null })
      ),
      then: (res: (v: { data: Array<Row> }) => unknown) => (
        log.push(parts.join(".")),
        Promise.resolve({ data: q.rows() }).then(res)
      ),
    };
    return q;
  }
  return {
    log,
    from,
    rpc: (fn: string, args: Row) => (
      log.push(`rpc:${fn}:${JSON.stringify(args)}`),
      Promise.resolve(rpc ? rpc(args) : { data: null })
    ),
  };
}

/** A JWT-shaped token with this payload (the signature is not checked here). */
function jwt(payload: Row): string {
  const b64 = btoa(JSON.stringify(payload))
    .replace(/=+$/, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  return `h.${b64}.s`;
}

Deno.test(
  "bearerAuthorized accepts the cron secret, the service key and this project's service JWT",
  () => {
    Deno.env.set("CAMPAIGN_PULSE_CRON_SECRET", "cron");
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "svc");
    Deno.env.set("SUPABASE_PROJECT_ID", "proj");
    const cases = [
      null,
      "Bearer cron",
      "Bearer svc",
      "Bearer x",
      `Bearer ${jwt({ role: "service_role" })}`,
      `Bearer ${jwt({ role: "service_role", ref: "proj" })}`,
      `Bearer ${jwt({ role: "service_role", ref: "other" })}`,
      `Bearer ${jwt({ role: "authenticated", ref: "proj" })}`,
      "Bearer a.%%%.b",
    ];
    assertEquals(cases.map(bearerAuthorized), [
      false,
      true,
      true,
      false,
      true,
      true,
      false,
      false,
      false,
    ]);
  },
);

Deno.test(
  "getMetaToken uses the org's key, else the shared source's",
  async () => {
    const db = fakeDb({
      tenant_integrations: [
        {
          id: "i1",
          tenant_id: "t1",
          integration_type: "facebook",
          is_active: true,
          api_key: "own",
        },
        {
          id: "i2",
          tenant_id: "t2",
          integration_type: "facebook_lead_ads",
          is_active: true,
          api_key: null,
          shared_from_integration_id: "src",
        },
        { id: "src", tenant_id: "t9", is_active: true, api_key: "shared" },
      ],
    });
    assertEquals(
      [
        await getMetaToken(db, "t1"),
        await getMetaToken(db, "t2"),
        await getMetaToken(db, "t3"),
      ],
      ["own", "shared", null],
    );
    assertEquals(db.log.length, 4);
  },
);

Deno.test("queuePulseWhatsApp queues through claude_notify_david", async () => {
  const db = fakeDb({}, (a) => ({ data: { queued: a.p_chat_id !== "no" } }));
  assertEquals(
    [
      await queuePulseWhatsApp(db, "t1", "acme", "hi", "972500000000"),
      await queuePulseWhatsApp(db, "t1", "acme", "hi", "no"),
    ],
    [true, false],
  );
  assertEquals(
    db.log[0],
    'rpc:claude_notify_david:{"p_message":"hi","p_tenant":"t1","p_chat_id":"972500000000"}',
  );
});

Deno.test(
  "loadTeamManagerDeliveryPlans plans the org's team managers by managed agency",
  async () => {
    const db = fakeDb({
      user_roles: [
        { tenant_id: "t1", role: "team_manager", user_id: "u1" },
        { tenant_id: "t1", role: "team_manager", user_id: "u2" },
        { tenant_id: "t2", role: "team_manager", user_id: "u3" },
      ],
      profiles: [
        { id: "u1", full_name: "Dana", campaigners: { phone: "0501234567" } },
        { id: "u2", full_name: "Noa", campaigners: null },
      ],
      user_managed_agencies: [
        { user_id: "u1", agency_id: "a1" },
        { user_id: "u2", agency_id: "a1" },
      ],
    });
    const plans = await loadTeamManagerDeliveryPlans(db, "t1", "acme", [
      { client_id: "c1", agency_id: "a1" },
      { client_id: "c2", agency_id: "a2" },
    ]);
    assertEquals(
      plans.map((p) => [p.key, p.role, p.clientIds]),
      [["manager:u1", "team_manager", ["c1"]]],
    );
    assertEquals(
      await loadTeamManagerDeliveryPlans(fakeDb({}), "t1", "acme", []),
      [],
    );
  },
);

Deno.test("runDailyClientRetention stays paused", async () => {
  assertEquals(await runDailyClientRetention(), {
    mode: "retention_daily",
    enabled: false,
    sent: false,
    queued: false,
  });
});
