import { assertEquals } from "jsr:@std/assert@1";
import { executeSendAsDavid } from "./send-as-david.ts";
import { executeSendMessage } from "./send-message.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

const groupId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const chat = "120363000000000000-1234567890@g.us";
const direct = { surface: "agent_direct" };

const group = {
  id: groupId,
  group_name: "ביברטק",
  group_chat_id: chat,
  tenant_id: "t1",
};

Deno.test(
  "a group send calls claude_send_as_david with its chat id",
  async () => {
    const f = executorClient(
      [group, { status: "queued", log_id: "l1", chat_id: chat }],
      200,
      direct,
    );
    const result = await executeSendMessage(
      { contact_type: "group", contact_id: groupId, message_text: "עדכון" },
      f.context,
    );
    const query = new URL(f.calls[0].url).searchParams;
    assertEquals(query.get("is_blocked"), "eq.false");
    assertEquals(query.get("tenant_id"), "eq.t1");
    assertEquals(
      new URL(f.calls[1].url).pathname,
      "/rest/v1/rpc/claude_send_as_david",
    );
    assertEquals(f.calls[1].body, {
      p_recipient: chat,
      p_content: "עדכון",
      p_requested_by: "aios-mcp",
    });
    assertEquals(result, {
      sent_to: "ביברטק",
      status: "queued",
      log_id: "l1",
      chat_id: chat,
    });
  },
);

Deno.test("a phone send needs no lookup", async () => {
  const f = executorClient([{ status: "queued" }], 200, direct);
  const result = await executeSendAsDavid(
    { contact_type: "phone", contact_id: "050-123-4567", message_text: "hi" },
    f.context,
  );
  assertEquals(f.calls.length, 1);
  assertEquals(f.calls[0].body, {
    p_recipient: "050-123-4567",
    p_content: "hi",
    p_requested_by: "aios-mcp",
  });
  assertEquals(result, { sent_to: "050-123-4567", status: "queued" });
});

Deno.test("only the MCP surface may send in David's name", async () => {
  for (const surface of [undefined, "whatsapp", "internal_chat"]) {
    const f = executorClient([], 200, { surface });
    const result = await executeSendAsDavid(
      { contact_type: "phone", contact_id: "0501234567", message_text: "hi" },
      f.context,
    );
    assertEquals(result.success, false);
    assertEquals(f.calls.length, 0);
  }
});

Deno.test("a missing or blocked group sends nothing", async () => {
  const f = executorClient([null], 200, direct);
  const result = await executeSendAsDavid(
    { contact_type: "group", contact_id: groupId, message_text: "hi" },
    f.context,
  );
  assertEquals(result.success, false);
  assertEquals(f.calls.length, 1);
});

Deno.test("a malformed phone sends nothing", async () => {
  const f = executorClient([], 200, direct);
  const result = await executeSendAsDavid(
    { contact_type: "phone", contact_id: "abc", message_text: "hi" },
    f.context,
  );
  assertEquals(result.success, false);
  assertEquals(f.calls.length, 0);
});

Deno.test("a refusal of the RPC comes back as the error", async () => {
  const f = executorClient(
    [{ message: "claude_send_as: david already sent 30 messages" }],
    400,
    direct,
  );
  const result = await executeSendAsDavid(
    { contact_type: "phone", contact_id: "0501234567", message_text: "hi" },
    f.context,
  );
  assertEquals(result.success, false);
  assertEquals(String(result.error).includes("already sent"), true);
});
