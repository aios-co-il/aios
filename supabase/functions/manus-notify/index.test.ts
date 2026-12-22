import { assertEquals } from "jsr:@std/assert@1";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

Deno.test(
  "invalid explicit destinations fail before any lookup or send",
  async () => {
    let calls = 0;

    await withRuntime(
      {
        env: {
          SUPABASE_URL: "https://notify-test.supabase.co",
          SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
          MANUS_MCP_BEARER: null,
        },
        fetch: () => {
          calls++;
          return Promise.reject(
            new Error("Unexpected notification network call"),
          );
        },
      },
      async () => {
        const handler = await servedHandler(
          new URL("./index.ts", import.meta.url),
        );

        for (const chat_id of [
          null,
          42,
          {},
          [],
          "",
          "  ",
          "not-a-phone",
          "00",
          "00@c.us",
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
      },
    );
  },
);
