// connectNumber: a failed first request does not delete a line that a
// repeated request completed in the meantime.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { fakePlatform, NUMBER, TENANT, USER } from "./handler.test-fixture.ts";
import { connectNumber } from "./save-line.ts";

/** A REST stub; `webhookRecordedLater` is what a later read of the mapping shows. */
function stubAdmin(webhookRecordedLater: boolean) {
  const deletes: Array<string> = [];
  let mappingReads = 0;
  const json = (body: unknown) =>
    new Response(JSON.stringify(body), {
      headers: { "Content-Type": "application/json" },
    });
  const stub = (input: RequestInfo | URL, init?: RequestInit) => {
    const call = new Request(input, init);
    const path = new URL(call.url).pathname.replace(/^\/rest\/v1/, "");
    if (call.method === "DELETE") {
      deletes.push(path);
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    if (path === "/kapso_whatsapp_lines" && call.method === "GET") {
      mappingReads++;
      // The first read is existingLine's: no mapping yet.
      return Promise.resolve(
        json(
          mappingReads > 1 && webhookRecordedLater
            ? { kapso_webhook_id: "wh-9" }
            : null,
        ),
      );
    }
    if (path === "/tenant_integrations" && call.method === "POST") {
      return Promise.resolve(json({ id: "line-1" }));
    }
    return Promise.resolve(new Response(null, { status: 201 }));
  };
  const admin = createClient("http://supabase.test", "key", {
    global: { fetch: stub },
  });
  return { admin, deletes };
}

async function failingConnect(webhookRecordedLater: boolean) {
  const { admin, deletes } = stubAdmin(webhookRecordedLater);
  const { platform } = fakePlatform([NUMBER], true);
  const deps = {
    admin,
    platform,
    webhookSecret: "s",
    supabaseUrl: "http://supabase.test",
    appUrl: null,
  };
  await assertRejects(() =>
    connectNumber(
      NUMBER,
      "cust-1",
      { userId: USER, tenantId: TENANT, isSuperAdmin: false },
      deps,
      platform,
    ),
  );
  return deletes;
}

Deno.test("a failed new line is removed when nobody completed it", async () => {
  assertEquals(await failingConnect(false), ["/tenant_integrations"]);
});

Deno.test(
  "a failed request keeps a line a repeated request completed",
  async () => {
    assertEquals(await failingConnect(true), []);
  },
);
