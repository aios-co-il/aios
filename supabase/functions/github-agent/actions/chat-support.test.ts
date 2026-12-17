import { assertEquals } from "jsr:@std/assert@1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "npm:zod@3.25.76";
import type { Database } from "../../_shared/database.types.ts";
import { withRuntime } from "../../_shared/testing/served-handler.ts";
import { handleChatSupport } from "./chat-support.ts";

const writtenStatus = z.object({ status: z.string() });
const supportReply = z.object({
  response: z.string(),
  requires_approval: z.boolean(),
});

for (const { flag, expected, action, queued } of [
  { flag: true, expected: true, action: "deploy", queued: true },
  { flag: false, expected: false, action: "deploy", queued: false },
  { flag: "true", expected: true, action: "deploy", queued: true },
  { flag: "false", expected: false, action: "deploy", queued: false },
  { flag: true, expected: true, action: 0, queued: false },
  { flag: true, expected: true, action: 1, queued: false },
] as const) {
  Deno.test(
    `chat support normalizes approval ${JSON.stringify(flag)} and action ${JSON.stringify(action)}`,
    async () => {
      const tables: Array<string> = [];
      const logs: Array<string> = [];

      await withRuntime(
        {
          env: {},
          fetch: async (input, init) => {
            const request = new Request(input, init);
            const url = new URL(request.url);
            if (url.pathname.startsWith("/rest/v1/")) {
              const table = url.pathname.split("/").at(-1) || "";
              tables.push(table);
              const row = writtenStatus.parse(await request.json());
              if (table === "agent_action_log") {
                logs.push(row.status);
              }

              return new Response(null, { status: 201 });
            }

            return Response.json({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      response: "Reply",
                      action_needed: action,
                      requires_approval: flag,
                    }),
                  },
                },
              ],
            });
          },
        },
        async () => {
          const client = createClient<Database>(
            "https://github-test.supabase.co",
            "test-service-key",
            { auth: { persistSession: false, autoRefreshToken: false } },
          );

          const response = await handleChatSupport(
            client,
            { action: "chat_support", tenant_id: "tenant", message: "Help" },
            null,
            "tenant",
            "key",
            null,
          );
          const body = supportReply.parse(await response.json());

          assertEquals(tables.includes("agent_approval_queue"), queued);
          assertEquals(body.requires_approval, expected);
          assertEquals(body.response.includes("⏳"), queued);
          assertEquals(logs, [queued ? "pending_approval" : "success"]);
        },
      );
    },
  );
}
