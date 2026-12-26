import { assertEquals } from "jsr:@std/assert@1";

import {
  callServedHandler,
  loadServedHandler,
} from "../_shared/client-send/served-handler.ts";
import { assertRefusesBadRequests } from "../_shared/http/webhook-body.test-fixture.ts";

const handler = await loadServedHandler(new URL("./index.ts", import.meta.url));

Deno.test(
  "webhook-google-analytics-sync refuses scanner requests with a 4xx",
  async (t) => {
    await assertRefusesBadRequests(t, handler);
  },
);

Deno.test(
  "webhook-google-analytics-sync parses a posted body and checks its records",
  async () => {
    const request = new Request(
      "http://fn.test/webhook-google-analytics-sync",
      {
        method: "POST",
        body: JSON.stringify({ table_id: "t1" }),
      },
    );

    const { response, rest } = await callServedHandler(
      handler,
      request,
      {},
      null,
    );

    assertEquals(response.status, 400);
    assertEquals(await response.json(), {
      success: false,
      error: "Missing or invalid records array",
    });
    assertEquals(rest, []);
  },
);
