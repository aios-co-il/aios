import { assertEquals } from "jsr:@std/assert@1";

Deno.test(
  "invalid explicit destinations fail before any lookup or send",
  async () => {
    const savedServe = Object.getOwnPropertyDescriptor(Deno, "serve");
    if (!savedServe) {
      throw new Error("Deno.serve descriptor is unavailable");
    }
    const savedFetch = globalThis.fetch;
    const keys = [
      "SUPABASE_URL",
      "SUPABASE_SERVICE_ROLE_KEY",
      "MANUS_MCP_BEARER",
    ];
    const savedEnv = keys.map((key) => [key, Deno.env.get(key)] as const);
    let handler: ((req: Request) => Promise<Response>) | undefined;
    let calls = 0;

    try {
      Deno.env.set("SUPABASE_URL", "https://notify-test.supabase.co");
      Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test-service-key");
      Deno.env.delete("MANUS_MCP_BEARER");
      Object.defineProperty(Deno, "serve", {
        configurable: true,
        value: (received: (req: Request) => Promise<Response>) => {
          handler = received;
          return {};
        },
      });
      globalThis.fetch = () => {
        calls++;
        return Promise.reject(
          new Error("Unexpected notification network call"),
        );
      };
      await import("./index.ts");
      if (!handler) {
        throw new Error("Notification handler was not registered");
      }

      for (const chat_id of [
        null,
        42,
        {},
        [],
        "",
        "  ",
        "not-a-phone",
        "120363000000@g.us",
      ]) {
        const response = await handler(
          new Request("https://notify-test.invalid", {
            method: "POST",
            headers: { Authorization: "Bearer test-service-key" },
            body: JSON.stringify({
              tenant_id: "tenant",
              message: "hi",
              chat_id,
            }),
          }),
        );
        assertEquals(response.status, 400);
        const body = await response.json();
        assertEquals(body.fields, ["chat_id"]);
      }

      assertEquals(calls, 0);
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
