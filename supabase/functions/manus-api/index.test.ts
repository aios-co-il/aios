import { assertEquals } from "jsr:@std/assert@1";

Deno.test(
  "task creation records the authenticated user or an internal caller",
  async () => {
    const savedServe = Object.getOwnPropertyDescriptor(Deno, "serve");
    if (!savedServe) {
      throw new Error("Deno.serve descriptor is unavailable");
    }
    const savedFetch = globalThis.fetch;
    const keys = [
      "SUPABASE_URL",
      "SUPABASE_SERVICE_ROLE_KEY",
      "SUPABASE_ANON_KEY",
    ];
    const savedEnv = keys.map((key) => [key, Deno.env.get(key)] as const);
    const inserts: Array<unknown> = [];
    let handler: ((req: Request) => Promise<Response>) | undefined;

    try {
      Deno.env.set("SUPABASE_URL", "https://creator-test.supabase.co");
      Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test-service-key");
      Deno.env.set("SUPABASE_ANON_KEY", "test-anon-key");
      Object.defineProperty(Deno, "serve", {
        configurable: true,
        value: (received: (req: Request) => Promise<Response>) => {
          handler = received;
          return {};
        },
      });
      globalThis.fetch = async (input, init) => {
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
      };
      await import("./index.ts");
      if (!handler) {
        throw new Error("Manus API handler was not registered");
      }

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
    } finally {
      Object.defineProperty(Deno, "serve", savedServe);
      globalThis.fetch = savedFetch;
      for (const [key, value] of savedEnv) {
        if (value === undefined) {
          Deno.env.delete(key);
        } else {
          Deno.env.set(key, value);
        }
      }
    }
  },
);
