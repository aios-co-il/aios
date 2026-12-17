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
      { integration_id: undefined, green_api_integration_id: "line" },
    );
  },
);
