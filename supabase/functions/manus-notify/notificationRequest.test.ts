import { assertEquals } from "jsr:@std/assert@1";
import { readNotifyRequest, readNotifyStep } from "./notificationRequest.ts";

Deno.test(
  "an omitted destination keeps the existing recipient selection",
  () => {
    assertEquals(
      readNotifyRequest({ tenant_id: "tenant", message: "hello" }).success,
      true,
    );
  },
);

Deno.test("a valid explicit private phone retains its trimmed identity", () => {
  const result = readNotifyRequest({
    tenant_id: "tenant",
    message: " hello ",
    chat_id: " +972-50-123-4567@c.us ",
  });
  if (!result.success) {
    throw result.error;
  }

  assertEquals(result.data, {
    tenant_id: "tenant",
    message: "hello",
    chat_id: "+972-50-123-4567@c.us",
  });
});

Deno.test(
  "invalid sender identifiers cannot replace a valid configured sender",
  () => {
    assertEquals(
      readNotifyStep({ integration_id: 42, green_api_integration_id: "line" }),
      { integrationId: "line" },
    );
  },
);

Deno.test("an invalid selected sender cannot fall back to another line", () => {
  assertEquals(
    readNotifyStep({ green_api_integration_id: 42, integration_id: "line" }),
    null,
  );
});

Deno.test("empty sender pins retain the existing fallback order", () => {
  for (const green_api_integration_id of [null, "", 0, false]) {
    assertEquals(
      readNotifyStep({ green_api_integration_id, integration_id: "line" }),
      { integrationId: "line" },
    );
  }

  assertEquals(readNotifyStep({}), { integrationId: null });
});
