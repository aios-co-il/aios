import { assertEquals } from "jsr:@std/assert@1";

import {
  callServedHandler,
  loadServedHandler,
} from "../_shared/client-send/served-handler.ts";
import { assertRefusesBadRequests } from "../_shared/http/webhook-body-refusal.test-fixture.ts";

const handler = await loadServedHandler(new URL("./index.ts", import.meta.url));

Deno.test(
  "webhook-google-ads-sync refuses scanner requests with a 4xx",
  async (t) => {
    await assertRefusesBadRequests(t, handler);
  },
);

Deno.test("webhook-google-ads-sync still syncs a posted record", async () => {
  const request = new Request("http://fn.test/webhook-google-ads-sync", {
    method: "POST",
    body: JSON.stringify({
      table_id: "t1",
      start_date: "2026-12-01",
      records: [{ campaign_id: "c1", campaign_name: "C", date: "2026-12-02" }],
    }),
  });

  const { response, rest } = await callServedHandler(
    handler,
    request,
    {
      "GET /crm_tables": [
        { id: "t1", tenant_id: "tenant-1", integration_settings: {} },
      ],
    },
    null,
  );

  assertEquals(response.status, 200);
  assertEquals(
    rest.some((call) => call.method === "POST" && call.path === "/crm_records"),
    true,
  );
});
