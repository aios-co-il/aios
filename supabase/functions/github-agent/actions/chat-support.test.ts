import { assertEquals } from "jsr:@std/assert@1";
import { handleChatSupport } from "./chat-support.ts";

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
      const logs: Array<{ status?: string }> = [];
      const client = {
        from(table: string) {
          tables.push(table);
          return {
            insert: (row: { status?: string }) => {
              if (table === "agent_action_log") {
                logs.push(row);
              }
              return Promise.resolve({ error: null });
            },
          };
        },
      };
      const originalFetch = globalThis.fetch;
      globalThis.fetch = () =>
        Promise.resolve(
          Response.json({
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
          }),
        );

      try {
        const response = await handleChatSupport(
          client,
          { action: "chat_support", tenant_id: "tenant", message: "Help" },
          null,
          "tenant",
          "key",
          null,
        );
        const body = await response.json();

        assertEquals(tables.includes("agent_approval_queue"), queued);
        assertEquals(body.requires_approval, expected);
        assertEquals(body.response.includes("⏳"), queued);
        assertEquals(
          logs.map((log) => log.status),
          [queued ? "pending_approval" : "success"],
        );
      } finally {
        globalThis.fetch = originalFetch;
      }
    },
  );
}
