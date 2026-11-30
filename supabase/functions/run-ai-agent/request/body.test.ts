import { describe, it } from "jsr:@std/testing@1/bdd";
import {
  assertEquals,
  assertStrictEquals,
  assertThrows,
} from "jsr:@std/assert@1";
import { runAgentRequestSchema } from "./body.ts";

describe("request body", () => {
  it("request body keeps typed fields and treats wrongly typed values as absent", () => {
    const body = runAgentRequestSchema.parse({
      agent_id: 42,
      command_text: "hello",
      temperature: 0.4,
      tenant_id: "tenant-1",
      lead_data: { phone: "0501234567", channel: "whatsapp_private" },
      task_skills: ["copywriter", 7, "seo"],
      conversation_history: [{ role: "user", content: "hi" }],
      pin_skills_only: true,
      stream: "yes",
      wa_notify: {
        surface: "whatsapp",
        tenant_id: "tenant-1",
        automation_id: null,
        connection_user_id: "u1",
        chat_id: "972@c.us",
        phone_number: null,
        is_group: false,
      },
      carmen_automation: ["not", "an", "object"],
      context_metadata: { source: "command_center_sidebar" },
      workshop_item_id: "item-1",
    });
    assertStrictEquals(body.agent_id, undefined);
    assertStrictEquals(body.command_text, "hello");
    assertStrictEquals(body.temperature, 0.4);
    assertStrictEquals(body.tenant_id, "tenant-1");
    assertEquals(body.lead_data, {
      phone: "0501234567",
      channel: "whatsapp_private",
    });
    assertEquals(body.task_skills, ["copywriter", "seo"]);
    assertEquals(body.conversation_history, [{ role: "user", content: "hi" }]);
    assertStrictEquals(body.pin_skills_only, true);
    assertStrictEquals(body.stream, undefined);
    assertStrictEquals(body.wa_notify?.chat_id, "972@c.us");
    assertStrictEquals(body.wa_notify?.is_group, false);
    assertStrictEquals(body.carmen_automation, undefined);
    assertEquals(body.context_metadata, { source: "command_center_sidebar" });
    assertStrictEquals(body.direct_tool, undefined);
    assertStrictEquals(body.workshop_item_id, "item-1");
  });

  it("partial WhatsApp targets retain scope without a delivery target", () => {
    const body = runAgentRequestSchema.parse({
      wa_notify: { surface: "whatsapp", chat_id: "972501234567@c.us", x: 1 },
    });
    assertStrictEquals(body.wa_notify, null);
    assertEquals(body.wa_chat_scope, {
      chat_id: "972501234567@c.us",
      is_group: null,
    });
  });

  it("string and numeric automation IDs retain their classification", () => {
    assertStrictEquals(
      runAgentRequestSchema.parse({ automation_id: "a1" }).automation_id,
      "a1",
    );
    assertStrictEquals(
      runAgentRequestSchema.parse({ automation_id: 7 }).automation_id,
      "7",
    );
    for (const value of ["", 0, false, null, undefined]) {
      assertStrictEquals(
        runAgentRequestSchema.parse({ automation_id: value }).automation_id,
        undefined,
      );
    }
  });

  it("non-object bodies are rejected and any truthy direct_tool is a direct call", () => {
    for (const value of [null, "x", [1]]) {
      assertThrows(() => runAgentRequestSchema.parse(value));
    }
    assertEquals(
      runAgentRequestSchema.parse({ direct_tool: true }).direct_tool,
      {
        args: {},
      },
    );
    assertStrictEquals(
      runAgentRequestSchema.parse({ direct_tool: 0 }).direct_tool,
      undefined,
    );
    const call = runAgentRequestSchema.parse({
      direct_tool: { action: "call", name: "list_clients", args: { q: "a" } },
    }).direct_tool;
    assertStrictEquals(call?.action, "call");
    assertEquals(call?.args, { q: "a" });
    assertEquals(
      runAgentRequestSchema.parse({
        direct_tool: { action: "list", args: "x" },
      }).direct_tool?.args,
      {},
    );
  });
});
