import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { assertEquals } from "jsr:@std/assert@1";

import type { Database } from "../_shared/database.types.ts";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import { recordSendEvent, type SendEvent } from "./send-event.ts";

const URL_BASE = "https://db.example";

/** The table a REST call reads or writes. */
function tableOf(url: URL): string {
  return url.pathname.split("/").at(-1) ?? "";
}

/** The same message id in two orgs. */
function chatRow(tenant_id: string) {
  return {
    id: `chat-${tenant_id}`,
    tenant_id,
    provider: "manus_wa",
    read_at: null,
    "raw_provider_data->>messageId": "MSG1",
    raw_provider_data: { messageId: "MSG1", paced: true },
  };
}

function setup() {
  const http = fakeSupabaseHttp({
    supabaseUrl: URL_BASE,
    tables: { chat_messages: [chatRow("org-a"), chatRow("org-b")] },
  });
  const db = createClient<Database>(URL_BASE, "key", {
    global: { fetch: http.fetch },
    auth: { persistSession: false },
  });

  return {
    record(payload: SendEvent) {
      return recordSendEvent(db, "org-a", payload);
    },
    writes() {
      return http.calls.filter((call) => call.method === "PATCH");
    },
  };
}

Deno.test(
  "a failed send marks the message and the logs of the org only",
  async () => {
    const { record, writes } = setup();
    const answer = await record({
      event: "send_result",
      messageId: "MSG1",
      status: "failed",
      error: "expired",
    });

    assertEquals(answer?.status, 200);
    // The two logs are updated together, in either order.
    assertEquals(
      writes()
        .map((call) => tableOf(call.url))
        .sort(),
      ["broadcast_recipients", "chat_messages", "claude_send_as_log"],
    );
    for (const { url } of writes()) {
      assertEquals(url.searchParams.get("tenant_id"), "eq.org-a");
    }
    const [chat] = writes();
    assertEquals(chat.url.searchParams.get("id"), "eq.chat-org-a");
    assertEquals(chat.body, {
      raw_provider_data: {
        messageId: "MSG1",
        paced: true,
        delivery_status: "failed",
        delivery_error: { message: "expired" },
      },
    });
  },
);

Deno.test("a sent message is marked sent and no log is touched", async () => {
  const { record, writes } = setup();
  await record({ event: "send_result", messageId: "MSG1", status: "sent" });

  assertEquals(writes().length, 1);
  assertEquals(writes()[0].body, {
    raw_provider_data: {
      messageId: "MSG1",
      paced: true,
      delivery_status: "sent",
    },
  });
});

Deno.test("an unknown message asks the gateway to report again", async () => {
  const { record } = setup();
  const answer = await record({
    event: "send_result",
    messageId: "NOT-SAVED-YET",
    status: "sent",
  });
  assertEquals(answer?.status, 404);
});

Deno.test(
  "a read receipt still sets read_at, a delivery one does not",
  async () => {
    const { record, writes } = setup();
    await record({ event: "message_ack", messageId: "MSG1", ack: 2 });
    assertEquals(writes().length, 0);

    await record({ event: "message_ack", messageId: "MSG1", ack: 3 });
    assertEquals(writes().length, 1);
  },
);

Deno.test("an incoming message is not a send event", async () => {
  const { record } = setup();
  assertEquals(await record({ event: "message", messageId: "MSG1" }), null);
});
