import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { withConsoleErrors } from "../_shared/testing/console-errors.ts";
import { loadWhatsAppChat, whatsAppChatInstructions } from "./whatsapp-chat.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";

type Answer = { data: unknown; error: { message: string } | null };

/** A client whose reads return `answers` by table; it records each read's columns and filters. */
function client(answers: Record<string, Answer>) {
  const reads: Array<{ table: string; columns: string; filters: string }> = [];
  const db = {
    from(table: string) {
      const read = { table, columns: "", filters: "" };
      reads.push(read);
      const query = {
        select(columns: string) {
          read.columns = columns;
          return query;
        },
        eq(column: string, value: unknown) {
          read.filters += `${column}=${value};`;
          return query;
        },
        gte: () => query,
        order: () => query,
        limit: () => query,
        maybeSingle: () => Promise.resolve(answers[table]),
      };
      return query;
    },
  };
  return { db: db as unknown as DbClient, reads };
}

Deno.test(
  "a call reads the last private WhatsApp messages, oldest first",
  async () => {
    const { db, reads } = client({
      carmen_project_requests: { data: { conversation_id: "c1" }, error: null },
      ai_conversations: {
        data: {
          t1: { role: "assistant", content: "הגוגל אדס לא שלנו" },
          t2: { role: "user", content: "מה עם הלקוח?" },
          t3: null,
        },
        error: null,
      },
    });

    const chat = await loadWhatsAppChat(db, USER, TENANT);

    assertEquals(chat, {
      conversationId: "c1",
      turns: [
        { role: "user", content: "מה עם הלקוח?" },
        { role: "assistant", content: "הגוגל אדס לא שלנו" },
      ],
    });
    assertStringIncludes(reads[0].filters, "reply_whatsapp->>is_group=false;");
    for (const read of reads) {
      assertStringIncludes(read.filters, `tenant_id=${TENANT};`);
      assertStringIncludes(read.filters, `user_id=${USER};`);
    }
    assertStringIncludes(reads[1].columns, "t1:messages->-1, t2:messages->-2");
    assertStringIncludes(
      chat ? whatsAppChatInstructions(chat) : "",
      "- את: הגוגל אדס לא",
    );
  },
);

Deno.test(
  "no WhatsApp request, or a failed read, leaves the call without it",
  async () => {
    const none = client({
      carmen_project_requests: { data: null, error: null },
    });
    assertEquals(await loadWhatsAppChat(none.db, USER, TENANT), null);

    const broken = client({
      carmen_project_requests: { data: null, error: { message: "down" } },
    });
    const { result, logged } = await withConsoleErrors(() =>
      loadWhatsAppChat(broken.db, USER, TENANT),
    );
    assertEquals(result, null);
    assertStringIncludes(logged, "whatsapp chat read failed");
  },
);
