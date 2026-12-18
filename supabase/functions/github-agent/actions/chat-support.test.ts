import { assertEquals } from "jsr:@std/assert@1";
import { handleChatSupport } from "./chat-support.ts";

type Case = {
  flag: unknown;
  expected: boolean;
  action: unknown;
  queued: boolean;
  logStatus: string;
};

const flagVariants: Array<{ flag: unknown; queued: boolean }> = [
  { flag: true, queued: true },
  { flag: false, queued: false },
  { flag: "true", queued: true },
  { flag: "True", queued: true },
  { flag: "TRUE", queued: true },
  { flag: "false", queued: true },
  { flag: "yes", queued: true },
  { flag: "1", queued: true },
  { flag: 1, queued: true },
  { flag: [], queued: true },
  { flag: {}, queued: true },
  { flag: undefined, queued: true },
  { flag: null, queued: true },
];

for (const { flag, queued } of flagVariants) {
  Deno.test(
    `chat support approval flag ${JSON.stringify(flag)} queues when action set`,
    async () => {
      const tables: Array<string> = [];
      const logs: Array<{ status?: string; action_details?: unknown }> = [];
      const client = {
        from(table: string) {
          tables.push(table);
          return {
            insert: (row: { status?: string; action_details?: unknown }) => {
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

        assertEquals(tables.includes("agent_approval_queue"), queued);
        assertEquals(body.requires_approval, queued);
        assertEquals(body.response.includes("⏳"), queued);
        assertEquals(
          logs.map((log) => log.status),
          [queued ? "pending_approval" : "success"],
        );
        const details = logs[0]?.action_details as {
          requires_approval_raw?: unknown;
        };
        assertEquals(details?.requires_approval_raw, flag);
      } finally {
        globalThis.fetch = originalFetch;
      }
    },
  );
}

for (const { flag, expected, action, queued, logStatus } of [
  {
    flag: true,
    expected: true,
    action: 0,
    queued: false,
    logStatus: "success",
  },
  {
    flag: true,
    expected: true,
    action: 1,
    queued: false,
    logStatus: "success",
  },
] satisfies Array<Case>) {
  Deno.test(
    `chat support rejects non-string action ${JSON.stringify(action)}`,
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
        assertEquals(
          logs.map((log) => log.status),
          [logStatus],
        );
      } finally {
        globalThis.fetch = originalFetch;
      }
    },
  );
}

Deno.test("chat support reports queue insert failures", async () => {
  const logs: Array<{ status?: string }> = [];
  const client = {
    from(table: string) {
      return {
        insert: (row: { status?: string }) => {
          if (table === "agent_action_log") {
            logs.push(row);
          }
          return Promise.resolve({
            error:
              table === "agent_approval_queue"
                ? { message: "insert denied" }
                : null,
          });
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
                action_needed: "code_fix",
                requires_approval: true,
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
    assertEquals(body.response.includes("insert denied"), true);
    assertEquals(body.response.includes("⏳"), false);
    assertEquals(
      logs.map((log) => log.status),
      ["error"],
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
