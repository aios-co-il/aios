import { assertEquals } from "jsr:@std/assert@1";
import { FakeTime } from "jsr:@std/testing@1/time";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

Deno.test(
  "task creation records the authenticated user or an internal caller",
  async () => {
    // Keep the SDK's background auth-refresh timers inside this test.
    const time = new FakeTime();
    const inserts: Array<unknown> = [];

    await withRuntime(
      {
        env: {
          SUPABASE_URL: "https://creator-test.supabase.co",
          SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
          SUPABASE_ANON_KEY: "test-anon-key",
        },
        fetch: async (input, init) => {
          const request = new Request(input, init);
          const url = new URL(request.url);
          if (url.pathname === "/auth/v1/user") {
            return Response.json({ id: "user-1" });
          }
          if (url.pathname === "/rest/v1/tenant_integrations") {
            return Response.json({
              id: "integration",
              settings: { api_key: "key" },
            });
          }
          if (url.hostname === "api.manus.ai" && url.pathname === "/v1/tasks") {
            return Response.json({
              task_id: "provider-task",
              task_url: "https://task.invalid",
            });
          }
          if (
            url.pathname === "/rest/v1/manus_tasks" &&
            request.method === "POST"
          ) {
            inserts.push(await request.json());
            return new Response(null, { status: 201 });
          }
          throw new Error(
            `Unexpected test request: ${request.method} ${url.pathname}`,
          );
        },
      },
      async () => {
        const handler = await servedHandler(
          new URL("./index.ts", import.meta.url),
        );

        for (const token of ["test-service-key", "external-user-token"]) {
          const response = await handler(
            new Request("https://creator-test.invalid", {
              method: "POST",
              headers: { Authorization: `Bearer ${token}` },
              body: JSON.stringify({
                action: "create_task",
                tenantId: "tenant",
                prompt: "hello",
              }),
            }),
          );
          assertEquals(response.status, 200);
          await response.body?.cancel();
        }

        assertEquals(inserts, [
          {
            tenant_id: "tenant",
            task_id: "provider-task",
            prompt: "hello",
            title: "hello",
            status: "pending",
            task_url: "https://task.invalid",
            created_by: null,
          },
          {
            tenant_id: "tenant",
            task_id: "provider-task",
            prompt: "hello",
            title: "hello",
            status: "pending",
            task_url: "https://task.invalid",
            created_by: "user-1",
          },
        ]);
      },
    ).finally(() => time.restore());
  },
);
