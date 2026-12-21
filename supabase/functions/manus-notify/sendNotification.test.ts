import { FakeTime } from "jsr:@std/testing@1/time";
import { assertEquals } from "jsr:@std/assert@1";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { withRuntime } from "../_shared/testing/served-handler.ts";
import { sendViaActionStep } from "./sendNotification.ts";

Deno.test(
  "an invalid selected line cannot send using a default line",
  async () => {
    using time = new FakeTime();
    void time;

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

Deno.test(
  "notification invocation reuses the service client and reports send failures",
  async () => {
    using time = new FakeTime();
    void time;

    const requests: Array<Request> = [];
    let status = 200;
    let rejectFetch = false;

    await withRuntime(
      {
        env: {
          SUPABASE_URL: "https://notify-test.supabase.co",
          SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
        },
        fetch: (input, init) => {
          const request = new Request(input, init);
          requests.push(request);
          if (rejectFetch) {
            return Promise.reject(new Error("test transport failure"));
          }
          return Promise.resolve(
            Response.json({ success: status === 200 }, { status }),
          );
        },
      },
      async () => {
        const args = {
          step: { action_type: "send_manus_message", configuration: {} },
          tenantId: "tenant",
          connectionUserId: "user",
          chatId: "972501234567@c.us",
          phoneNumber: "972501234567",
          isGroup: false,
          message: "hello",
        };
        const client = serviceClient();

        assertEquals(await sendViaActionStep(client, args), true);
        assertEquals(
          requests[0].url,
          "https://notify-test.supabase.co/functions/v1/send-manus-wa-message",
        );
        assertEquals(
          requests[0].headers.get("authorization"),
          "Bearer test-service-key",
        );
        assertEquals(requests[0].headers.get("apikey"), "test-service-key");
        assertEquals(await requests[0].json(), {
          tenantId: "tenant",
          senderUserId: "user",
          message: "hello",
          sendKind: "staff_alert",
          phoneNumber: "972501234567",
        });

        status = 503;
        assertEquals(await sendViaActionStep(client, args), false);
        rejectFetch = true;
        assertEquals(await sendViaActionStep(client, args), false);
      },
    );
  },
);
