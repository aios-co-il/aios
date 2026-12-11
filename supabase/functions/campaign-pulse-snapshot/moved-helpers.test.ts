import { assertEquals } from "jsr:@std/assert@1";

import { queuePulseWhatsApp } from "./delivery/queue-whatsapp.ts";
import { loadTeamManagerDeliveryPlans } from "./delivery/team-managers.ts";
import { getMetaToken } from "./meta-token.ts";
import { bearerAuthorized } from "./request/auth.ts";
import { fakeDb } from "./pulse-db.test-fixture.ts";
import { runDailyClientRetention } from "./retention.ts";

type Row = Record<string, unknown>;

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
  const db = fakeDb(
    {},
    { rpc: (_fn, a) => ({ data: { queued: a.p_chat_id !== "no" } }) },
  );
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
