import {
  assertEquals,
  assertRejects,
  assertStringIncludes,
} from "jsr:@std/assert@1";
import type { ToolExecutionContext } from "../tool-context.ts";
import { executeCreateBroadcast } from "./create-broadcast.ts";
import { executorClient } from "./executor-client.test-fixture.ts";
import { executeScheduleBroadcast } from "./schedule-broadcast.ts";
import { executeSendBroadcastNow } from "./send-broadcast-now.ts";
import { executeSendWhatsappList } from "./send-whatsapp-list.ts";
import { executeSendWhatsappViaGateway } from "./send-whatsapp-via-gateway.ts";

const LINE = "88888888-8888-4888-8888-888888888888";
const ONE_OFF = { agent_single_sends_only: true };
const REFUSED = "הודעות נקודתיות בלבד";

type Setup = {
  settings?: unknown;
  /** Single sends logged on the line in the last hour, this call's own included. */
  sent?: number;
  lineStatus?: number;
  context?: Partial<ToolExecutionContext>;
};

/** An org whose line has these settings. */
function org({
  settings = ONE_OFF,
  sent = 1,
  lineStatus = 200,
  context = {},
}: Setup = {}) {
  return executorClient(
    (request) => {
      const { pathname } = new URL(request.url);
      switch (pathname.split("/").at(-1)) {
        case "tenant_integrations":
          return new Response(
            JSON.stringify({
              id: LINE,
              integration_type: "manus_wa",
              settings,
            }),
            {
              status: lineStatus,
              headers: { "Content-Type": "application/json" },
            },
          );
        case "agent_approval_queue":
          if (request.method === "POST") {
            return { id: "a-1" };
          }
          return new Response(null, {
            headers: { "content-range": `*/${sent}` },
          });
        case "broadcasts":
          return {
            id: "b-1",
            name: "x",
            status: "draft",
            integration_id: LINE,
          };
        case "reserve_line_send_slot":
          return 0;
        default:
          return { success: true };
      }
    },
    200,
    { surface: "agent_direct", ...context },
  );
}

type Calls = ReturnType<typeof org>["calls"];

/** The calls that would start or send something. */
function started(calls: Calls) {
  return calls.filter(
    (c) => c.method === "POST" && !c.url.includes("reserve_line_send_slot"),
  );
}

/** One single send on the line. */
async function sendOne(setup: Setup) {
  const { calls, context } = org(setup);
  const result: Record<string, unknown> = await executeSendWhatsappViaGateway(
    { integrationId: LINE, phone: "0500000001", message: "שלום" },
    context,
  );
  return { result, calls, sent: started(calls).length };
}

Deno.test("a one-off line starts no list", async () => {
  const { calls, context } = org();
  const result: Record<string, unknown> = await executeSendWhatsappList(
    { phones: ["0521111111"], message: "שלום", integrationId: LINE },
    context,
  );
  assertStringIncludes(String(result.error), REFUSED);
  assertEquals(started(calls), []);
});

Deno.test(
  "a one-off line starts no broadcast by any of the tools",
  async () => {
    const tools = [
      (context: ToolExecutionContext) =>
        executeCreateBroadcast(
          {
            name: "x",
            body_text: "שלום",
            audience_source: "leads",
            integration_id: LINE,
          },
          context,
        ),
      (context: ToolExecutionContext) =>
        executeSendBroadcastNow({ broadcast_id: "b-1" }, context),
      (context: ToolExecutionContext) =>
        executeScheduleBroadcast(
          { broadcast_id: "b-1", scheduled_at: "2099-01-01T00:00:00Z" },
          context,
        ),
    ];
    for (const run of tools) {
      const { calls, context } = org();
      await assertRejects(() => run(context), Error, REFUSED);
      assertEquals(started(calls), []);
    }
  },
);

Deno.test(
  "a one-off line stops single sends past its hourly number",
  async () => {
    assertEquals((await sendOne({ sent: 10 })).sent, 1);
    const over = await sendOne({ sent: 11 });
    assertEquals(over.sent, 0);
    assertStringIncludes(String(over.result.error), REFUSED);

    const settings = { ...ONE_OFF, agent_single_sends_per_hour: 3 };
    assertEquals((await sendOne({ settings, sent: 3 })).sent, 1);
    assertEquals((await sendOne({ settings, sent: 4 })).sent, 0);
  },
);

Deno.test("the count is this org's sends on this line", async () => {
  const { calls } = await sendOne({ sent: 1 });
  const count = calls.find((c) => c.url.includes("agent_approval_queue"));
  const params = new URL(String(count?.url)).searchParams;
  assertEquals(params.get("tenant_id"), "eq.t1");
  assertStringIncludes(String(params.get("or")), LINE);
});

Deno.test("an approved send and the in-app chat are not counted", async () => {
  const approved = await sendOne({
    sent: 50,
    context: { approval: { approvalId: "a-1" } },
  });
  assertEquals(approved.sent, 1);
  const chat = await sendOne({ sent: 50, context: { surface: "chat" } });
  assertEquals(chat.sent, 1);
});

Deno.test("any other line sends as before", async () => {
  assertEquals((await sendOne({ settings: {}, sent: 29 })).sent, 1);
  const { context } = org({ settings: {} });
  const result = await executeSendBroadcastNow(
    { broadcast_id: "b-1" },
    context,
  );
  assertEquals(result.pending_approval, true);
});

Deno.test(
  "nothing goes out when the line's settings can't be read",
  async () => {
    const { calls, context } = org({ lineStatus: 400 });
    await assertRejects(() =>
      executeSendBroadcastNow({ broadcast_id: "b-1" }, context),
    );
    assertEquals(started(calls), []);
  },
);
