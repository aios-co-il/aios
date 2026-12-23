import { FakeTime } from "jsr:@std/testing@1/time";
import { assertEquals } from "jsr:@std/assert@1";
import { mintCallbackToken } from "../_shared/agent-channel/hmac.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

Deno.test(
  "invalid event types are refused before callback session lookup",
  async () => {
    // Dispose SDK refresh intervals while keeping resource sanitizers enabled.
    const time = new FakeTime("2026-12-11T10:00:00Z");

    try {
      let calls = 0;

      await withRuntime(
        {
          env: {
            SUPABASE_URL: "https://channel-test.supabase.co",
            SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
          },
          fetch: () => {
            calls++;
            return Promise.reject(new Error("Unexpected callback lookup"));
          },
        },
        async () => {
          const handler = await servedHandler(
            new URL("./index.ts", import.meta.url),
          );

          for (const event_type of [null, "", 0, false, "custom"]) {
            const response = await handler(
              new Request("https://callback-test.invalid", {
                method: "POST",
                body: JSON.stringify({
                  conversation_id: "conversation",
                  session_id: "session",
                  content: "reply",
                  event_type,
                }),
              }),
            );

            assertEquals(response.status, 400);
            assertEquals(await response.json(), {
              error: "Unknown event_type",
            });
          }

          assertEquals(calls, 0);
        },
      );
    } finally {
      time.restore();
    }
  },
);

Deno.test(
  "a failed callback session lookup returns a retryable safe error",
  async () => {
    // Dispose SDK refresh intervals while keeping resource sanitizers enabled.
    const time = new FakeTime("2026-12-11T10:00:00Z");

    try {
      const calls: Array<string> = [];

      await withRuntime(
        {
          env: {
            SUPABASE_URL: "https://channel-test.supabase.co",
            SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
            AGENT_CHANNEL_CALLBACK_SECRET: "test-callback-secret",
          },
          fetch: (input, init) => {
            const url = new URL(new Request(input, init).url);
            calls.push(url.pathname);

            return Promise.resolve(
              Response.json(
                { code: "XX000", message: "private database failure" },
                { status: 400 },
              ),
            );
          },
        },
        async () => {
          const handler = await servedHandler(
            new URL("./index.ts", import.meta.url),
          );
          const response = await handler(
            new Request("https://channel-test.invalid", {
              method: "POST",
              headers: { Authorization: "Bearer callback-token" },
              body: JSON.stringify({
                conversation_id: "conversation",
                session_id: "session",
                tenant_id: "tenant",
                content: "reply",
              }),
            }),
          );

          assertEquals(response.status, 503);
          assertEquals(await response.json(), {
            error: "Unable to load callback session",
          });

          assertEquals(calls, ["/rest/v1/agent_channel_sessions"]);
        },
      );
    } finally {
      time.restore();
    }
  },
);

Deno.test(
  "a session failure during reply ingestion also remains retryable",
  async () => {
    // Dispose SDK refresh intervals while keeping resource sanitizers enabled.
    const time = new FakeTime("2026-12-11T10:00:00Z");

    try {
      let reads = 0;

      await withRuntime(
        {
          env: {
            SUPABASE_URL: "https://channel-test.supabase.co",
            SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
            AGENT_CHANNEL_CALLBACK_SECRET: "test-callback-secret",
          },
          fetch: (input, init) => {
            const url = new URL(new Request(input, init).url);

            assertEquals(url.pathname, "/rest/v1/agent_channel_sessions");
            reads++;
            return Promise.resolve(
              reads === 1
                ? Response.json({
                    id: "session",
                    tenant_id: "tenant",
                    conversation_id: "conversation",
                    provider: "cursor",
                  })
                : Response.json(
                    {
                      code: "XX000",
                      message: "private database failure",
                    },
                    { status: 400 },
                  ),
            );
          },
        },
        async () => {
          const token = await mintCallbackToken({
            sessionId: "session",
            conversationId: "conversation",
            tenantId: "tenant",
          });
          const handler = await servedHandler(
            new URL("./index.ts", import.meta.url),
          );
          const response = await handler(
            new Request("https://channel-test.invalid", {
              method: "POST",
              headers: { Authorization: `Bearer ${token}` },
              body: JSON.stringify({
                conversation_id: "conversation",
                session_id: "session",
                tenant_id: "tenant",
                content: "reply",
              }),
            }),
          );

          assertEquals(response.status, 503);
          assertEquals(await response.json(), {
            error: "Unable to load callback session",
          });
          assertEquals(reads, 2);
        },
      );
    } finally {
      time.restore();
    }
  },
);
