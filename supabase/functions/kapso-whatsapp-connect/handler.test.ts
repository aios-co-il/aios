// kapso-whatsapp-connect `start`: only members start a setup, and the
// return path stays in the app.
import { assertEquals } from "jsr:@std/assert@1";
import {
  connect,
  CUSTOMER,
  fakePlatform,
  NUMBER,
  TENANT,
} from "./handler.test-fixture.ts";

Deno.test("start refuses a user outside the organization", async () => {
  const { platform, calls } = fakePlatform([NUMBER]);

  const { response } = await connect(
    { action: "start", return_path: "/t/acme/whatsapp" },
    platform,
    { "GET /tenant_users": [] },
  );

  assertEquals(response.status, 403);
  assertEquals(calls, []);
});

Deno.test("start refuses a return path outside the app", async () => {
  const { platform, calls } = fakePlatform([NUMBER]);

  const { response } = await connect(
    { action: "start", return_path: "//evil.example/x" },
    platform,
  );

  assertEquals(response.status, 400);
  assertEquals(await response.json(), {
    error: "valid_return_path_required",
  });
  assertEquals(calls, []);
});

Deno.test(
  "start returns a setup link that comes back to the page",
  async () => {
    const { platform, calls } = fakePlatform([NUMBER]);

    const { response } = await connect(
      { action: "start", return_path: "/t/acme/whatsapp" },
      platform,
    );

    assertEquals(response.status, 200);
    assertEquals(await response.json(), {
      success: true,
      url: "https://app.kapso.ai/setup/abc",
    });
    assertEquals(calls[0], {
      name: "findOrCreateCustomer",
      args: [TENANT, "Acme"],
    });
    assertEquals(calls[1], {
      name: "createSetupLink",
      args: [
        CUSTOMER,
        `https://aios.co.il/t/acme/whatsapp?kapso_tenant=${TENANT}&kapso=connected`,
        `https://aios.co.il/t/acme/whatsapp?kapso_tenant=${TENANT}&kapso=failed`,
      ],
    });
  },
);
