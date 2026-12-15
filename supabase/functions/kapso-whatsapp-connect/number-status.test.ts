// Only numbers Kapso reports as connected are saved (isConnected, and the
// `complete` handler that applies it).
import { assertEquals } from "jsr:@std/assert@1";
import { connect, fakePlatform, NUMBER } from "./handler.test-fixture.ts";
import { isConnected } from "./number-status.ts";

Deno.test("connected, or without a status, counts as connected", () => {
  assertEquals(isConnected({ status: "CONNECTED" }), true);
  assertEquals(isConnected({ status: "connected" }), true);
  assertEquals(isConnected({ status: null }), true);
});

Deno.test("any other status is not connected", () => {
  assertEquals(isConnected({ status: "DISCONNECTED" }), false);
  assertEquals(isConnected({ status: "PENDING" }), false);
});

Deno.test(
  "complete saves no number Kapso reports as disconnected",
  async () => {
    const { platform } = fakePlatform([{ ...NUMBER, status: "DISCONNECTED" }]);

    const { response, rest } = await connect(
      { action: "complete", phone_number_id: "555" },
      platform,
      { "POST /tenant_integrations": [{ id: "line-1" }] },
    );

    assertEquals(response.status, 404);
    assertEquals(
      rest.some((call) => call.path === "/tenant_integrations"),
      false,
    );
  },
);
