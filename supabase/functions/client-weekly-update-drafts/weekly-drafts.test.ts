import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { composeWeeklyUpdate, type WeeklyFacts } from "./compose.ts";
import { fakeDb } from "./fake-db.test-fixture.ts";
import { weekKey } from "./queue.ts";
import { runWeeklyDrafts } from "./run.ts";

const NOW = new Date("2026-12-20T05:00:00Z"); // Sunday 07:00 in Israel
const T = "11111111-1111-4111-8111-111111111111";
const G = "22222222-2222-4222-8222-222222222222";

function client(id: string, fields: Record<string, unknown> = {}) {
  return {
    id,
    tenant_id: T,
    name: `לקוח ${id}`,
    whatsapp_group_id: G,
    weekly_update_enabled: true,
    status: "active",
    ...fields,
  };
}
function snapshot(clientId: string, fields: Record<string, unknown> = {}) {
  return {
    tenant_id: T,
    client_id: clientId,
    calculated_at: "2026-12-20T03:00:00Z",
    spend_7d: 1234.4,
    leads_7d: 20,
    cpl_7d: 61.7,
    cpl_change_pct: -12.4,
    is_ecommerce: false,
    purchases_7d: 0,
    revenue_7d: 0,
    roas_7d: null,
    data_fresh_through: "2026-12-19",
    ...fields,
  };
}
function world() {
  return {
    clients: [
      client("c1"),
      client("c2", { whatsapp_group_id: null }),
      client("c3"),
      client("c4"),
      client("c5", { weekly_update_enabled: false }),
      client("c6", { status: "paused" }),
    ],
    whatsapp_groups: [
      { id: G, tenant_id: T, group_name: "קבוצת לקוח", is_blocked: false },
    ],
    campaign_pulse_snapshots: [
      snapshot("c1"),
      snapshot("c3", { calculated_at: "2026-12-18T00:00:00Z" }),
      snapshot("c4", { spend_7d: 0, leads_7d: 0 }),
    ],
    ai_agents: [{ id: "carmen", tenant_id: T, name: "כרמן", is_active: true }],
    agent_approval_queue: [] as Array<Record<string, unknown>>,
  };
}

Deno.test("weekKey is the Israel Sunday of the week", () => {
  assertEquals(weekKey(NOW), "2026-12-20");
  assertEquals(weekKey(new Date("2026-12-19T23:30:00Z")), "2026-12-20"); // Sun 01:30 IL
  assertEquals(weekKey(new Date("2026-12-24T12:00:00Z")), "2026-12-20");
});

Deno.test(
  "composeWeeklyUpdate writes the week's numbers in Hebrew lines",
  () => {
    const facts: WeeklyFacts = {
      clientName: "בילבי",
      freshThrough: "2026-12-19",
      spend: 1234.4,
      leads: 20,
      cpl: 61.7,
      cplChangePct: -12.4,
      isEcommerce: false,
      purchases: 0,
      revenue: 0,
      roas: null,
    };
    assertEquals(
      composeWeeklyUpdate(facts),
      [
        "שלום בילבי, הנה העדכון השבועי על הקמפיינים לימים 13.12 עד 19.12:",
        "הוצאה על פרסום: 1,234 ₪",
        "לידים: 20",
        "עלות לליד: 62 ₪ (ירידה של 12% לעומת השבוע הקודם)",
        "נמשיך לעקוב ולשפר. יש שאלות? אנחנו כאן.",
      ].join("\n"),
    );
    const shop = composeWeeklyUpdate({
      ...facts,
      leads: 0,
      isEcommerce: true,
      purchases: 7,
      revenue: 5000,
      roas: 4.05,
      cplChangePct: 3,
    });
    assertEquals(shop.includes("לידים"), false);
    assertStringIncludes(shop, "רכישות: 7, הכנסות: 5,000 ₪");
    assertStringIncludes(shop, "החזר על הפרסום (ROAS): 4.0");
  },
);

Deno.test(
  "runWeeklyDrafts queues one draft per active opted-in client",
  async () => {
    const tables = world();
    const { db, inserted } = fakeDb(tables);
    const input = { now: NOW, tenantId: null, clientId: null, dryRun: false };
    const outcomes = await runWeeklyDrafts(db, input);
    assertEquals(
      outcomes.map((o) => [o.client_id, o.status, o.reason ?? null]),
      [
        ["c1", "queued", null],
        ["c2", "skipped", "no_group"],
        ["c3", "skipped", "no_pulse"],
        ["c4", "skipped", "no_activity"],
      ],
    );
    assertEquals(inserted.length, 1);
    const row = inserted[0].row;
    assertEquals(row.action_type, "agent_direct_tool");
    assertEquals(row.tool_name, "send_message");
    assertEquals(row.status, "pending");
    assertEquals(row.requested_by, null);
    assertEquals(
      (row.tool_input as Record<string, unknown>).contact_type,
      "group",
    );
    assertEquals((row.tool_input as Record<string, unknown>).contact_id, G);
    assertEquals((row.context as Record<string, unknown>).week, "2026-12-20");
    assertEquals(row.expires_at, "2026-12-22T05:00:00.000Z");

    const again = await runWeeklyDrafts(db, input);
    assertEquals(again[0].status, "already_queued");
    assertEquals(inserted.length, 1);
  },
);

Deno.test("a dry run composes without queueing", async () => {
  const { db, inserted } = fakeDb(world());
  const outcomes = await runWeeklyDrafts(db, {
    now: NOW,
    tenantId: T,
    clientId: "c1",
    dryRun: true,
  });
  assertEquals(outcomes.length, 1);
  assertEquals(outcomes[0].status, "draft");
  assertStringIncludes(outcomes[0].text ?? "", "שלום לקוח c1");
  assertEquals(inserted.length, 0);
});
