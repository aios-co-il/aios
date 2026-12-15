import { assertEquals, assertMatch } from "jsr:@std/assert@1";

import { fakeFetch } from "../testing/fake-fetch.ts";
import { postManusWaSend, senderAccepted } from "./manus-send.ts";

Deno.test("postManusWaSend", async (t) => {
  await t.step("stamps the send's kind on the body", async () => {
    const fetch = fakeFetch();
    await postManusWaSend("staff_alert", { tenantId: "t1" }, fetch.impl);
    assertEquals(fetch.calls[0].body, {
      tenantId: "t1",
      sendKind: "staff_alert",
    });
    assertMatch(fetch.calls[0].url, /\/functions\/v1\/send-manus-wa-message$/);
  });

  await t.step("senderAccepted is true only on a 2xx answer", () => {
    const base = { sent: false, error: null, providerMessageId: null };
    assertEquals(
      senderAccepted({ ...base, status: "delivery_unknown", httpStatus: 202 }),
      true,
    );
    assertEquals(
      senderAccepted({ ...base, status: "failed", httpStatus: 403 }),
      false,
    );
    assertEquals(
      senderAccepted({ ...base, status: "delivery_unknown", httpStatus: null }),
      false,
    );
  });
});
