import { assertEquals } from "jsr:@std/assert@1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../_shared/database.types.ts";
import { seedMessages, seedTasks, seedConversations } from "./seedActivity.ts";

for (const table of ["tasks", "chat_messages"] as const) {
  Deno.test(
    `${table} backfill preserves source access while counting successful writes`,
    async () => {
      let writes = 0;
      const payloads: Array<{ summary?: unknown }> = [];
      const warnings: Array<unknown> = [];
      const warn = console.warn;
      console.warn = (...args: Array<unknown>) => {
        warnings.push(args);
      };
      const client = createClient<Database>(
        "https://test.supabase.co",
        "test-key",
        {
          auth: { autoRefreshToken: false, persistSession: false },
          global: {
            fetch: async (input, init) => {
              const request = new Request(input, init);
              const url = new URL(request.url);
              if (request.method === "GET") {
                assertEquals(url.pathname, `/rest/v1/${table}`);
                assertEquals(url.searchParams.get("tenant_id"), "eq.tenant");
                return Response.json(
                  table === "tasks"
                    ? [
                        {
                          id: "first",
                          title: "First",
                          notes: "Private note",
                          campaigner_id: "member",
                        },
                        {
                          id: "second",
                          title: "Second",
                          notes: "Private note",
                          campaigner_id: "member",
                        },
                      ]
                    : [
                        { id: "first", message_text: "First message" },
                        { id: "second", message_text: "Second message" },
                      ],
                );
              }
              assertEquals(url.pathname, "/rest/v1/carmen_memory_pointers");
              writes++;
              payloads.push(await request.json());
              return writes === 1
                ? Response.json(
                    {
                      code: "23514",
                      message: "Rejected",
                      details: null,
                      hint: null,
                    },
                    { status: 400 },
                  )
                : Response.json([], { status: 201 });
            },
          },
        },
      );

      try {
        const count =
          table === "tasks"
            ? await seedTasks(client, "tenant")
            : await seedMessages(client, "tenant", 90);

        assertEquals(count, table === "tasks" ? 1 : 0);
        assertEquals(writes, table === "tasks" ? 2 : 0);
        assertEquals(
          payloads.map((row) => row.summary),
          table === "tasks" ? [null, null] : [],
        );
        assertEquals(warnings.length, table === "tasks" ? 1 : 0);
      } finally {
        console.warn = warn;
      }
    },
  );
}

Deno.test(
  "conversation backfill skips malformed excerpts and continues with valid rows",
  async () => {
    const writes: Array<{ entity_id: string; summary: string }> = [];
    const client = createClient<Database>("https://memory.test", "key", {
      auth: { autoRefreshToken: false, persistSession: false },
      global: {
        fetch: async (input, init) => {
          const request = new Request(input, init);
          if (request.method === "GET") {
            return Response.json([
              {
                id: "private",
                messages: [{ role: "user", content: "private-marker" }, null],
              },
              { id: "valid", messages: [{ role: "user", content: "Valid" }] },
            ]);
          }
          writes.push(await request.json());
          return Response.json([], { status: 201 });
        },
      },
    });
    assertEquals(await seedConversations(client, "tenant"), 1);
    assertEquals(
      writes.map((row) => row.entity_id),
      ["valid"],
    );
    assertEquals(JSON.stringify(writes).includes("private-marker"), false);
  },
);
