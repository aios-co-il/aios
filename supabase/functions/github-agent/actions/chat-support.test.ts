import { assertEquals } from "jsr:@std/assert@1";
import { handleChatSupport } from "./chat-support.ts";

for (const flag of [true, false, "true", "false"]) {
  Deno.test(
    `chat support normalizes approval flag ${JSON.stringify(flag)}`,
    async () => {
      const tables: Array<string> = [];
      const client = {
        from(table: string) {
          tables.push(table);
          return { insert: () => Promise.resolve({ error: null }) };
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
                    action_needed: "deploy",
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
        const expected = flag === true || flag === "true";

        assertEquals(tables.includes("agent_approval_queue"), expected);
        assertEquals(body.requires_approval, expected);
        assertEquals(body.response.includes("⏳"), expected);
      } finally {
        globalThis.fetch = originalFetch;
      }
    },
  );
}
