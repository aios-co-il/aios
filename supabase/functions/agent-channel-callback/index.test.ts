import { assertEquals } from "jsr:@std/assert@1";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

Deno.test(
  "invalid event types are refused before callback session lookup",
  async () => {
    let calls = 0;

    await withRuntime(
      {
        env: {},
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
          assertEquals(await response.json(), { error: "Unknown event_type" });
        }

        assertEquals(calls, 0);
      },
    );
  },
);
