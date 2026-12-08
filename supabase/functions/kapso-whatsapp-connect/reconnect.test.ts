// kapso-whatsapp-connect `complete` for a number the organization already
// has: a Kapso line keeps its owner and settings, a direct line is refused.
import { assertEquals } from "jsr:@std/assert@1";
import {
  bodyOf,
  connect,
  fakePlatform,
  type LineWrite,
  NUMBER,
  TENANT,
  USER,
} from "./handler.test-fixture.ts";

Deno.test(
  "complete again keeps the line's owner, visibility and other settings",
  async () => {
    const { platform } = fakePlatform([NUMBER]);

    const { response, rest } = await connect(
      { action: "complete", phone_number_id: "555" },
      platform,
      {
        "GET /kapso_whatsapp_lines": [
          {
            integration_id: "line-1",
            tenant_id: TENANT,
            kapso_webhook_id: "wh-1",
          },
        ],
        "GET /tenant_integrations": [
          {
            user_id: USER,
            connection_visibility: "private",
            settings: { carmen_role: "none", waba_id: "old-waba" },
          },
        ],
        "PATCH /tenant_integrations": [{ id: "line-1" }],
      },
    );

    assertEquals(response.status, 200);
    const updated = bodyOf(rest, "PATCH", "/tenant_integrations") as LineWrite &
      Record<string, unknown>;
    assertEquals(updated.settings.carmen_role, "none");
    assertEquals(updated.settings.waba_id, "waba-1");
    assertEquals("user_id" in updated, false);
    assertEquals("connection_visibility" in updated, false);
  },
);

Deno.test(
  "complete refuses a number the organization connected directly to Meta",
  async () => {
    const { platform, calls } = fakePlatform([NUMBER]);

    const { response, rest } = await connect(
      { action: "complete", phone_number_id: "555" },
      platform,
      {
        "GET /kapso_whatsapp_lines": [],
        "GET /tenant_integrations": [{ id: "direct-line" }],
      },
    );

    assertEquals(response.status, 409);
    assertEquals((await response.json()).error, "number_connected_directly");
    assertEquals(
      rest.some(
        (call) => call.method !== "GET" && !call.path.startsWith("/rpc/"),
      ),
      false,
    );
    assertEquals(
      calls.some((call) => call.name === "createMetaWebhook"),
      false,
    );
  },
);

Deno.test(
  "complete refuses a member without access to an existing private line",
  async () => {
    const { platform } = fakePlatform([NUMBER]);

    const { response, rest } = await connect(
      { action: "complete", phone_number_id: "555" },
      platform,
      {
        "GET /kapso_whatsapp_lines": [
          {
            integration_id: "line-1",
            tenant_id: TENANT,
            kapso_webhook_id: "wh-1",
          },
        ],
        "GET /tenant_integrations": [
          { user_id: "owner", connection_visibility: "private" },
        ],
        "GET /integration_user_permissions": [],
      },
    );

    assertEquals(response.status, 403);
    assertEquals(bodyOf(rest, "PATCH", "/tenant_integrations"), undefined);
  },
);
