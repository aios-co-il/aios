import { assertEquals } from "jsr:@std/assert@1";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { withRuntime } from "../_shared/testing/served-handler.ts";
import { sendViaActionStep } from "./sendNotification.ts";

Deno.test(
  "an invalid selected line cannot send using a default line",
  async () => {
    let calls = 0;

    await withRuntime(
      {
        env: {
          SUPABASE_URL: "https://notify-test.supabase.co",
          SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
        },
        fetch: () => {
          calls++;
          return Promise.resolve(new Response("{}"));
        },
      },
      async () => {
        const sent = await sendViaActionStep(serviceClient(), {
          step: {
            action_type: "send_manus_message",
            configuration: {
              green_api_integration_id: 42,
              integration_id: "other-line",
            },
          },
          tenantId: "tenant",
          connectionUserId: "user",
          chatId: "972501234567@c.us",
          phoneNumber: "972501234567",
          isGroup: false,
          message: "hello",
        });

        assertEquals(sent, false);
        assertEquals(calls, 0);
      },
    );
  },
);
