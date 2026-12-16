import { assertEquals } from "jsr:@std/assert@1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "./database.types.ts";
import { upsertPointer } from "./carmen-memory.ts";
import { indexChatMessage } from "../carmen-memory-worker/conversationIndex.ts";

Deno.test(
  "chat pointers and client cross-links do not copy source-scoped content",
  async () => {
    let writes = 0;
    const client = createClient<Database>("https://memory.test", "key", {
      auth: { autoRefreshToken: false, persistSession: false },
      global: {
        fetch: () => {
          writes++;
          throw new Error("Restricted message reached the store");
        },
      },
    });

    await indexChatMessage(client, "tenant", {
      id: "message",
      message_text: "private-line-content",
      sender_phone: "private-sender",
      client_id: "client",
    });

    assertEquals(writes, 0);
  },
);

Deno.test(
  "task notes are omitted from both pointer summaries and embeddings",
  async () => {
    const rows: Array<{ summary?: unknown; summary_embedding?: unknown }> = [];
    const client = createClient<Database>("https://memory.test", "key", {
      auth: { autoRefreshToken: false, persistSession: false },
      global: {
        fetch: async (input, init) => {
          const request = new Request(input, init);
          rows.push(await request.json());
          return Response.json([], { status: 201 });
        },
      },
    });

    await upsertPointer(client, {
      tenant_id: "tenant",
      category: "team",
      path: "team/member/tasks",
      entity_type: "task",
      entity_id: "task",
      title: "Task",
      summary: "private-task-notes",
      withEmbedding: true,
    });

    assertEquals(rows.length, 1);
    assertEquals(rows[0].summary, null);
    assertEquals(rows[0].summary_embedding, null);
  },
);
