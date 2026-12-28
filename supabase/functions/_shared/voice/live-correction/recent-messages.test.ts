import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../../supabase-clients.ts";
import {
  recentAppMessages,
  recentWhatsAppMessages,
} from "./recent-messages.ts";

/** A client whose every read answers `row`, recording its table and equality filters. */
function fakeDb(row: unknown, reads: Array<string>): DbClient {
  return {
    from: (table: string) => {
      const query: Record<string, unknown> = {
        eq: (column: string, value: unknown) => {
          reads.push(`${table}.${column}=${value}`);
          return query;
        },
        maybeSingle: () => Promise.resolve({ data: row, error: null }),
      };
      query.select = query.gte = query.order = query.limit = () => query;
      return query;
    },
  } as unknown as DbClient;
}

const turns = Array.from({ length: 8 }, (_, i) => ({
  role: "user",
  content: `הודעה ${i}`,
}));

Deno.test(
  "a private chat's last messages come from its own session",
  async () => {
    const reads: Array<string> = [];
    const messages = await recentWhatsAppMessages(
      fakeDb({ conversation_history: turns }, reads),
      "t1",
      "972500000001@c.us",
    );
    assertEquals(messages.length, 6);
    assertEquals(messages.at(-1), "הודעה 7");
    assertEquals(reads, [
      "carmen_whatsapp_sessions.tenant_id=t1",
      "carmen_whatsapp_sessions.chat_id=972500000001@c.us",
    ]);
  },
);

Deno.test(
  "the app's last messages are the user's own, in the org",
  async () => {
    const reads: Array<string> = [];
    const messages = await recentAppMessages(
      fakeDb({ messages: turns }, reads),
      "t1",
      "u1",
    );
    assertEquals(messages.length, 6);
    assertEquals(reads, [
      "ai_conversations.tenant_id=t1",
      "ai_conversations.user_id=u1",
    ]);
  },
);

Deno.test("no conversation gives no messages", async () => {
  assertEquals(await recentAppMessages(fakeDb(null, []), "t1", "u1"), []);
});
