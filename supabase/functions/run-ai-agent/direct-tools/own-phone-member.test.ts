import { assertEquals, assertMatch } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { executorClient } from "../executors/executor-client.test-fixture.ts";
import { executeTool } from "../tool-execution/execute.ts";
import { handleDirectTool } from "./handle.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";
const OTHER_USER = "99999999-9999-4999-8999-999999999999";
const CAMPAIGNER = "55555555-5555-4555-8555-555555555555";
const RING = "33333333-3333-4333-8333-333333333333";
const REQUEST = "44444444-4444-4444-8444-444444444444";
const AT = new Date(Date.now() + 60 * 60_000).toISOString();

const STATE = {
  reminders: [
    { id: RING, task_id: null, text: "call", sound: "harp", rings_at: AT },
  ],
  rules: [],
  phones: [
    {
      app: "zumi",
      app_version: "0.9.65",
      calendar_allowed: true,
      sounds_allowed: true,
      synced_at: new Date().toISOString(),
    },
  ],
};

/** A campaigner's own Claude calls one tool through the real executor; the database is a fake. */
async function call(name: string, args: Record<string, unknown>) {
  const rows: Record<string, unknown> = {
    ai_agents: [{ id: "agent", is_carmen: true, active: true }],
    user_roles: [{ role: "campaigner" }],
    profiles: { campaigner_id: CAMPAIGNER, sales_person_id: null },
    campaigners: null,
    phone_ring_state: STATE,
    phone_request_add: {
      status: "added",
      id: REQUEST,
      app: "zumi",
      synced_at: new Date().toISOString(),
    },
  };
  const { context, calls } = executorClient((request: Request) => {
    const table = new URL(request.url).pathname.split("/").at(-1) ?? "";
    return table === "phone_reminders" && request.method === "POST"
      ? { id: RING }
      : (rows[table] ?? []);
  });
  const response = await handleDirectTool(
    {
      tenant_id: TENANT,
      user_id: USER,
      direct_tool: { action: "call", caller: "claude-byo", name, args },
    } as Parameters<typeof handleDirectTool>[0],
    context.supabase,
    { executeTool },
  );
  function to(table: string) {
    return calls.filter((one) =>
      new URL(one.url).pathname.endsWith(`/${table}`),
    );
  }
  return { body: await response.json(), to };
}

describe("a member's own Claude and their phone", () => {
  it("saves a ring for that member, whoever the arguments name", async () => {
    const { body, to } = await call("ring_phone_reminder", {
      text: "call",
      ring_at: AT,
      sound: "harp",
      user_id: OTHER_USER,
      tenant_id: OTHER_USER,
    });

    const [saved] = to("phone_reminders").filter(
      (one) => one.method === "POST",
    );
    const row = saved?.body as Record<string, unknown>;
    assertEquals(body.result.success, true);
    assertEquals([row.user_id, row.tenant_id], [USER, TENANT]);
  });

  it("lists that member's rings only", async () => {
    const { body, to } = await call("list_phone_rings", {
      user_id: OTHER_USER,
    });

    assertEquals(body.result.reminders.length, 1);
    assertEquals(to("phone_ring_state")[0]?.body, {
      p_tenant_id: TENANT,
      p_user_id: USER,
    });
  });

  it("cancels only a ring of that member", async () => {
    const { to } = await call("cancel_phone_ring", { id: RING });

    for (const one of [
      ...to("phone_reminders"),
      ...to("phone_meeting_rules"),
    ]) {
      const query = new URL(one.url).searchParams;
      assertEquals(query.get("user_id"), `eq.${USER}`);
      assertEquals(query.get("tenant_id"), `eq.${TENANT}`);
    }
    assertEquals(to("phone_reminders").length, 1);
  });

  it("leaves an action on that member's phone, whoever the arguments name", async () => {
    const { body, to } = await call("run_on_phone", {
      action: "turn_on_gps",
      user_id: OTHER_USER,
      tenant_id: OTHER_USER,
    });

    assertEquals(body.result.status, "waiting_on_phone");
    assertMatch(body.result.link, new RegExp(`/phone/${REQUEST}$`));
    assertEquals(to("phone_request_add")[0]?.body, {
      p_tenant_id: TENANT,
      p_user_id: USER,
      p_tool: "turn_on_gps",
      p_arguments: {},
      p_needs: "turn_on_gps",
    });
  });

  it("gives that member a navigation link", async () => {
    const { body } = await call("get_navigation_link", { destination: "חיפה" });

    assertEquals(body.result.links.length, 2);
  });

  it("finds a task only among the tasks that member sees in AIOS", async () => {
    const { body, to } = await call("ring_phone_reminder", { task: "budget" });

    const query = new URL(to("tasks")[0]?.url ?? "").searchParams;
    assertEquals(query.get("tenant_id"), `eq.${TENANT}`);
    assertEquals(
      query.getAll("or").includes(`(campaigner_id.eq.${CAMPAIGNER})`),
      true,
    );
    assertMatch(body.result.error, /לא נמצאה משימה/);
  });
});
