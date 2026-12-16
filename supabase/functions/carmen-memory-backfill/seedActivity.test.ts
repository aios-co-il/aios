import { assertEquals } from "jsr:@std/assert@1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../_shared/database.types.ts";
import { seedMessages, seedTasks } from "./seedActivity.ts";

for (const table of ["tasks", "chat_messages"] as const) {
  Deno.test(
    `${table} backfill counts successful writes and continues after rejection`,
    async () => {
      let writes = 0;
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
                          campaigner_id: "member",
                        },
                        {
                          id: "second",
                          title: "Second",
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

        assertEquals(count, 1);
        assertEquals(writes, 2);
        assertEquals(warnings.length, 1);
      } finally {
        console.warn = warn;
      }
    },
  );
}
