import { assertEquals } from "jsr:@std/assert@1";
import { fakeSupabaseHttp } from "../../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../../_shared/testing/served-handler.ts";
import {
  DANI_PHONE,
  LINE,
  ORG,
  REPLIER,
  replyTables,
} from "./reply-forward.test-fixture.ts";

const SUPABASE_URL = "http://reply-forward.test";

/** The phones WhatsApp messages leave to when this message reaches the org's line. */
async function sentAfter(message: Record<string, unknown>) {
  const phones: Array<unknown> = [];
  const db = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    tables: replyTables({
      tenant_integrations: [
        {
          id: LINE,
          tenant_id: ORG,
          user_id: null,
          integration_type: "manus_wa",
          is_active: true,
          "settings->>instance_id": "inst-1",
          settings: { instance_id: "inst-1", carmen_role: "none" },
          api_key: null,
        },
      ],
    }),
  });
  /** The database, and the sender function the forward goes through. */
  async function fakeFetch(input: URL | RequestInfo, init?: RequestInit) {
    const request = new Request(input, init);
    if (request.url.endsWith("/functions/v1/send-manus-wa-message")) {
      phones.push((await request.json()).phoneNumber);
      return Response.json({ success: true });
    }
    return db.fetch(request);
  }
  const background: Array<Promise<unknown>> = [];
  Reflect.set(globalThis, "EdgeRuntime", {
    waitUntil: (work: Promise<unknown>) => background.push(work),
  });
  try {
    await withRuntime(
      {
        env: { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: "service" },
        fetch: fakeFetch,
      },
      async () => {
        const handler = await servedHandler(
          new URL("../index.ts", import.meta.url),
        );
        const response = await handler(
          new Request("http://webhook.test", {
            method: "POST",
            body: JSON.stringify({
              event: "message",
              instanceId: "inst-1",
              ...message,
            }),
          }),
        );
        assertEquals(response.status, 200);
        await response.body?.cancel();
        await Promise.all(background);
      },
    );
  } finally {
    Reflect.deleteProperty(globalThis, "EdgeRuntime");
  }
  return phones;
}

Deno.test({
  name: "a private reply reaches the person it answers; the line's own message does not",
  // supabase-js starts an unref'd auth refresh timer per client.
  sanitizeOps: false,
  sanitizeResources: false,
  fn: async () => {
    const reply = {
      messageId: "wamid-1",
      from: `${REPLIER}@c.us`,
      body: "מחר בעשר",
      fromMe: false,
    };
    assertEquals(await sentAfter(reply), [DANI_PHONE]);

    const own = {
      messageId: "wamid-2",
      from: "972500000005@c.us",
      to: `${REPLIER}@c.us`,
      body: "מחר בעשר",
      fromMe: true,
    };
    assertEquals(await sentAfter(own), []);
  },
});
