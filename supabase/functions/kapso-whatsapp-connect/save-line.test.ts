// kapso-whatsapp-connect `complete`: only the organization's own Kapso
// numbers become its lines, listed in kapso_whatsapp_lines with a webhook.
import { assertEquals } from "jsr:@std/assert@1";
import {
  bodyOf,
  connect,
  CUSTOMER,
  fakePlatform,
  type LineWrite,
  NUMBER,
  TENANT,
} from "./handler.test-fixture.ts";

Deno.test(
  "complete saves the number as a Kapso line with its webhook",
  async () => {
    const { platform, calls } = fakePlatform([NUMBER]);

    const { response, rest } = await connect(
      { action: "complete", phone_number_id: "555" },
      platform,
      { "POST /tenant_integrations": [{ id: "line-1" }] },
    );

    assertEquals(response.status, 200);
    const inserted = bodyOf(rest, "POST", "/tenant_integrations") as LineWrite;
    assertEquals(inserted.tenant_id, TENANT);
    assertEquals(inserted.instance_id, "555");
    assertEquals(inserted.settings.provider, "kapso");
    assertEquals(inserted.settings.waba_id, "waba-1");
    const listed = bodyOf(rest, "POST", "/kapso_whatsapp_lines") as Record<
      string,
      unknown
    >;
    assertEquals(
      [
        listed.integration_id,
        listed.tenant_id,
        listed.kapso_customer_id,
        listed.phone_number_id,
        listed.waba_id,
      ],
      ["line-1", TENANT, CUSTOMER, "555", "waba-1"],
    );
    assertEquals(
      calls.find((call) => call.name === "createMetaWebhook")?.args,
      [
        "555",
        "http://supabase.test/functions/v1/meta-whatsapp-webhook",
        "hook-secret",
      ],
    );
    const webhook = bodyOf(rest, "PATCH", "/kapso_whatsapp_lines") as Record<
      string,
      unknown
    >;
    assertEquals(webhook.kapso_webhook_id, "wh-1");
  },
);

Deno.test("complete again keeps the line and its webhook", async () => {
  const { platform, calls } = fakePlatform([NUMBER]);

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
        { user_id: "someone-else", connection_visibility: "org", settings: {} },
      ],
      "PATCH /tenant_integrations": [{ id: "line-1" }],
    },
  );

  assertEquals(response.status, 200);
  assertEquals(bodyOf(rest, "POST", "/tenant_integrations"), undefined);
  assertEquals(
    calls.some((call) => call.name === "createMetaWebhook"),
    false,
  );
});

Deno.test("complete ignores a number of another Kapso customer", async () => {
  const { platform } = fakePlatform([{ ...NUMBER, customer_id: "cust-2" }]);

  const { response, rest } = await connect(
    { action: "complete", phone_number_id: "555" },
    platform,
  );

  assertEquals(response.status, 404);
  assertEquals(
    rest.some((call) => call.path === "/tenant_integrations"),
    false,
  );
});

Deno.test(
  "complete refuses a number another organization connected",
  async () => {
    const { platform, calls } = fakePlatform([NUMBER]);

    const { response } = await connect(
      { action: "complete", phone_number_id: "555" },
      platform,
      {
        "GET /kapso_whatsapp_lines": [
          {
            integration_id: "line-9",
            tenant_id: "other-tenant",
            kapso_webhook_id: null,
          },
        ],
      },
    );

    assertEquals(response.status, 409);
    assertEquals(
      calls.some((call) => call.name === "createMetaWebhook"),
      false,
    );
  },
);

Deno.test(
  "complete removes a new line when its webhook cannot be created",
  async () => {
    const { platform } = fakePlatform([NUMBER], true);

    const { response, rest } = await connect(
      { action: "complete", phone_number_id: "555" },
      platform,
      { "POST /tenant_integrations": [{ id: "line-1" }] },
    );

    assertEquals(response.status, 502);
    assertEquals(
      rest.some(
        (call) =>
          call.method === "DELETE" && call.path === "/tenant_integrations",
      ),
      true,
    );
  },
);
