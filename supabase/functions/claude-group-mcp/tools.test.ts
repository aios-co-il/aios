import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { GROUP_TOOL_DEFS } from "./tool-defs.ts";
import { callGroupTool } from "./tools.ts";

const KEY = "a".repeat(36);
const ARGS = {
  request_id: "11111111-1111-4111-8111-111111111111",
  reply_key: KEY,
};
const GROUP = "120363000000000001@g.us";
const TARGET = { surface: "whatsapp", tenant_id: "tenant", chat_id: GROUP };

type Call = { on: string; name: string; value: unknown };

/** A database whose key opens GROUP of "tenant" (or nothing), recording calls and filters. */
function fakeDb(opens: boolean) {
  const calls: Array<Call> = [];
  const rows: Record<string, unknown> = {
    whatsapp_groups: { id: "group-row" },
    chat_messages: [
      {
        direction: "outbound",
        message_text: "  תשובה ",
        sender_name: null,
        sender_phone: null,
        created_at: "2027-01-01T10:01:00Z",
      },
      {
        direction: "inbound",
        message_text: "שאלה",
        sender_name: "Dana",
        sender_phone: "972521234567",
        created_at: "2027-01-01T10:00:00Z",
      },
    ],
  };
  /** One query chain on a table. */
  function from(table: string) {
    /** What the chain resolves to. */
    function result() {
      return Promise.resolve({ data: rows[table], error: null });
    }
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: (name: string, value: unknown) => {
        calls.push({ on: table, name, value });
        return chain;
      },
      gte: () => chain,
      order: () => chain,
      limit: result,
      maybeSingle: result,
    };
    return chain;
  }
  /** One database function: what a valid key opens, or no row. */
  function rpc(name: string, value: unknown) {
    calls.push({ on: "rpc", name, value });
    const row =
      name === "claude_group_request_chat"
        ? { tenant_id: "tenant", group_chat_id: GROUP }
        : { reply_whatsapp: TARGET };
    return Promise.resolve({ data: opens ? [row] : [], error: null });
  }
  return { sb: { from, rpc } as unknown as DbClient, calls };
}

/** A line that records where each answer went. */
function line(works = true) {
  const sent: Array<{ target: unknown; text: string }> = [];
  /** Stands in for sendWhatsAppAnswer. */
  function send(_sb: DbClient, target: unknown, text: string) {
    sent.push({ target, text });
    return Promise.resolve(works);
  }
  return { send, sent };
}

Deno.test("group tools without a valid key", async (t) => {
  await t.step(
    "a missing or malformed key never reaches the database",
    async () => {
      for (const args of [
        {},
        { ...ARGS, reply_key: "x" },
        { ...ARGS, request_id: "1" },
      ]) {
        const { sb, calls } = fakeDb(true);
        for (const { name } of GROUP_TOOL_DEFS) {
          assertEquals(await callGroupTool(sb, name, args), {
            error: "request_id or reply_key is not valid",
          });
        }
        assertEquals(calls, []);
      }
    },
  );

  await t.step(
    "a key the database refuses reads and sends nothing",
    async () => {
      const { sb, calls } = fakeDb(false);
      const { send, sent } = line();
      for (const { name } of GROUP_TOOL_DEFS) {
        const result = await callGroupTool(
          sb,
          name,
          { ...ARGS, text: "היי" },
          send,
        );
        assertStringIncludes(
          JSON.stringify(result),
          name === "group_work"
            ? "nothing was handed over"
            : "this request is closed",
        );
      }
      assertEquals(sent, []);
      assertEquals(
        calls.every((call) => call.on === "rpc"),
        true,
      );
    },
  );

  await t.step("a tool that is not listed does nothing", async () => {
    const { sb, calls } = fakeDb(true);
    assertEquals(await callGroupTool(sb, "team_brief", ARGS), {
      error: "tool not available",
    });
    assertEquals(calls, []);
  });
});

Deno.test("group_messages", async (t) => {
  await t.step(
    "reads the key's org and group, whatever the arguments name",
    async () => {
      const { sb, calls } = fakeDb(true);
      const result = await callGroupTool(sb, "group_messages", {
        ...ARGS,
        tenant_id: "other",
        group_chat_id: "120363000000000009@g.us",
        group_id: "other-row",
      });
      assertEquals(result, {
        messages: [
          { at: "2027-01-01T10:00:00Z", from: "Dana", text: "שאלה" },
          { at: "2027-01-01T10:01:00Z", from: "הקו שלנו", text: "תשובה" },
        ],
      });
      const filters = calls.filter((call) => call.on !== "rpc");
      assertEquals(filters, [
        { on: "whatsapp_groups", name: "tenant_id", value: "tenant" },
        { on: "whatsapp_groups", name: "group_chat_id", value: GROUP },
        { on: "whatsapp_groups", name: "is_blocked", value: false },
        { on: "chat_messages", name: "tenant_id", value: "tenant" },
        { on: "chat_messages", name: "group_id", value: "group-row" },
        { on: "chat_messages", name: "is_blocked", value: false },
      ]);
    },
  );
});

Deno.test("group_reply", async (t) => {
  await t.step("answers the key's group only", async () => {
    const { sb } = fakeDb(true);
    const { send, sent } = line();
    const result = await callGroupTool(
      sb,
      "group_reply",
      { ...ARGS, text: " היי ", chat_id: "972521234567@c.us" },
      send,
    );
    assertEquals(result, { ok: true, sent: true });
    assertEquals(sent as Array<unknown>, [{ target: TARGET, text: "היי" }]);
  });

  await t.step(
    "an empty, too long or key-holding answer is not counted",
    async () => {
      const { sb, calls } = fakeDb(true);
      const { send, sent } = line();
      for (const text of ["  ", "א".repeat(4001), `המפתח ${KEY}`]) {
        const result = await callGroupTool(
          sb,
          "group_reply",
          { ...ARGS, text },
          send,
        );
        assertEquals(Object.keys(result as object), ["error"]);
      }
      assertEquals(calls, []);
      assertEquals(sent, []);
    },
  );

  await t.step("says so when the line did not send", async () => {
    const { sb } = fakeDb(true);
    const result = await callGroupTool(
      sb,
      "group_reply",
      { ...ARGS, text: "היי" },
      line(false).send,
    );
    assertEquals(result, { error: "the WhatsApp send failed" });
  });
});
