import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../../_shared/database.types.ts";
import { executorClient } from "../executors/executor-client.test-fixture.ts";
import { executeTool } from "../tool-execution/execute.ts";
import { orgApprovalAnswer } from "./gate.ts";

const USER = "22222222-2222-4222-8222-222222222222";
const LEAD = "33333333-3333-4333-8333-333333333333";
const LINE = "44444444-4444-4444-8444-444444444444";
const NEW_ROW = "55555555-5555-4555-8555-555555555555";
const OPEN_ROW = "66666666-6666-4666-8666-666666666666";

type Rows = Record<string, unknown>;

/** An org with the switch on, one lead, one gateway line and two lead stages. */
const SWITCH_ON: Rows = {
  tenant_agent_approval_settings: { outbound_requires_approval: true },
  leads: {
    phone: "0501234567",
    company_name: "Acme",
    contact_name: "דנה",
    tenant_id: "t1",
  },
  tenant_integrations: { id: LINE },
  lead_pipeline_stages: [
    { stage_key: "new", label: "חדש" },
    { stage_key: "won", label: "נסגר" },
  ],
  lead_statuses: [{ status_key: "not_relevant", label: "לא רלוונטי" }],
  agent_approval_queue: [],
};

const SEND = {
  contact_type: "lead",
  contact_id: LEAD,
  message_text: "שלום דנה",
};

/** One gate call against `rows` (table → reply); inserts answer with NEW_ROW. */
function scenario(
  name: string,
  rows: Rows = SWITCH_ON,
  surface: string | null = "whatsapp",
) {
  return executorClient(
    (request) => {
      const table = new URL(request.url).pathname.split("/").at(-1) ?? "";
      if (request.method === "POST") {
        return { id: NEW_ROW };
      }
      if (!(table in rows)) {
        throw new Error(`Unexpected request: ${request.method} ${request.url}`);
      }
      return rows[table];
    },
    200,
    { name, surface, actorUserId: USER, userId: USER, agentId: "agent" },
  );
}

/** The queue rows a scenario inserted. */
function inserted(calls: ReturnType<typeof scenario>["calls"]) {
  return calls
    .filter((call) => call.method === "POST")
    .map((call) => call.body as Rows);
}

Deno.test("orgApprovalAnswer: switch on", async (t) => {
  await t.step(
    "a message to a lead waits, in the caller's tenant",
    async () => {
      const test = scenario("send_message");
      const answer = await orgApprovalAnswer(SEND, test.context);
      assertEquals(answer?.pending_approval, true);
      assertEquals(answer?.approval_id, NEW_ROW);
      const [row] = inserted(test.calls);
      assertEquals(
        [row.tenant_id, row.requested_by, row.action_type, row.tool_name],
        ["t1", USER, "agent_direct_tool", "send_message"],
      );
      assertEquals(row.title, "שליחת וואטסאפ אל דנה");
      assertEquals(row.description, "שלום דנה");
      assertEquals(row.tool_input, SEND);
      const setting = test.calls.find((call) =>
        call.url.includes("tenant_agent_approval_settings"),
      );
      assertEquals(setting?.url.includes("tenant_id=eq.t1"), true);
    },
  );

  await t.step("a gateway message waits with its line pinned", async () => {
    const test = scenario("send_whatsapp_via_gateway");
    const args = { phone: "0501234567", message: "שלום" };
    await orgApprovalAnswer(args, test.context);
    assertEquals(inserted(test.calls)[0].tool_input, {
      ...args,
      integrationId: LINE,
    });
  });

  await t.step("a status change waits with the stage it resolves", async () => {
    const test = scenario("update_lead_status");
    await orgApprovalAnswer({ lead_id: LEAD, status: "נסגר" }, test.context);
    const [row] = inserted(test.calls);
    assertEquals(row.title, "שינוי סטטוס הליד דנה ל-נסגר");
    assertEquals(row.tool_input, { lead_id: LEAD, status: "won" });
  });

  await t.step("an org with no row waits too", async () => {
    const test = scenario("send_message", {
      ...SWITCH_ON,
      tenant_agent_approval_settings: [],
    });
    const answer = await orgApprovalAnswer(SEND, test.context);
    assertEquals(answer?.pending_approval, true);
  });

  await t.step("a repeated call reuses the open request", async () => {
    const test = scenario("send_message", {
      ...SWITCH_ON,
      agent_approval_queue: [
        { id: "other", tool_input: { ...SEND, message_text: "אחר" } },
        { id: OPEN_ROW, tool_input: SEND },
      ],
    });
    const answer = await orgApprovalAnswer(SEND, test.context);
    assertEquals(answer?.approval_id, OPEN_ROW);
    assertEquals(inserted(test.calls), []);
  });

  await t.step("a lead outside the caller's scope is not queued", async () => {
    for (const [name, args] of [
      ["send_message", SEND],
      ["update_lead_status", { lead_id: LEAD, status: "won" }],
    ] as const) {
      const test = scenario(name, { ...SWITCH_ON, leads: [] });
      const answer = await orgApprovalAnswer(args, test.context);
      assertEquals(answer?.success, false, name);
      assertEquals(inserted(test.calls), [], name);
    }
  });

  await t.step(
    "a failed read of the switch throws instead of sending",
    async () => {
      const test = scenario("send_message", {
        tenant_agent_approval_settings: new Response(
          JSON.stringify({ message: "down" }),
          { status: 500 },
        ),
      });
      await assertRejects(async () => {
        await orgApprovalAnswer(SEND, test.context);
      });
    },
  );
});

Deno.test("orgApprovalAnswer: calls that run now", async (t) => {
  await t.step("an org with the switch off", async () => {
    const test = scenario("send_message", {
      tenant_agent_approval_settings: { outbound_requires_approval: false },
    });
    assertEquals(await orgApprovalAnswer(SEND, test.context), null);
    assertEquals(inserted(test.calls), []);
  });

  await t.step(
    "Lilo and an approved row (surface agent_direct), without reading the switch",
    async () => {
      const test = scenario("send_message", {}, "agent_direct");
      assertEquals(await orgApprovalAnswer(SEND, test.context), null);
      assertEquals(test.calls, []);
    },
  );

  await t.step(
    "a group or free phone from a chat, which send_message refuses itself",
    async () => {
      for (const contact_type of ["group", "phone"]) {
        const test = scenario("send_message", {});
        const args = { ...SEND, contact_type };
        assertEquals(await orgApprovalAnswer(args, test.context), null);
      }
    },
  );

  await t.step("staff messages and reads", async () => {
    for (const name of ["send_whatsapp_to_staff", "list_leads"]) {
      const test = scenario(name, {});
      assertEquals(await orgApprovalAnswer({}, test.context), null, name);
    }
  });
});

Deno.test(
  "executeTool: with the switch on, a status change is queued and the lead is untouched",
  async () => {
    const writes: Array<string> = [];
    const supabase = createClient<Database>("https://x.supabase.co", "key", {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const request = new Request(input, init);
          const path = new URL(request.url).pathname;
          const table = path.split("/").at(-1) ?? "";
          if (request.method !== "GET" && !path.includes("/rpc/")) {
            writes.push(`${request.method} ${table}`);
          }
          const body =
            request.method === "POST"
              ? { id: NEW_ROW }
              : (SWITCH_ON[table] ?? []);
          return Promise.resolve(Response.json(body));
        },
      },
    });

    const result = (await executeTool({
      name: "update_lead_status",
      args: { lead_id: LEAD, status: "won" },
      supabase,
      tenantId: "t1",
      userId: USER,
      callerRole: "owner",
      surface: "internal_chat",
    })) as Rows;

    assertEquals(result.pending_approval, true);
    assertEquals(writes, ["POST agent_approval_queue"]);
  },
);
