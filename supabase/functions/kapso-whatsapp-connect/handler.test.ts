// kapso-whatsapp-connect: only members start a setup, a return path stays in
// the app, and only the organization's own Kapso numbers become its lines.
import { assertEquals } from "jsr:@std/assert@1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { callServedHandler } from "../_shared/client-send/served-handler.ts";
import type { KapsoConnectDeps } from "./contract.ts";
import { handleKapsoConnect } from "./handler.ts";
import type { KapsoPhoneNumber, KapsoPlatform } from "./platform.ts";
import { KapsoApiError } from "./platform-response.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";
const CUSTOMER = "cust-1";

const NUMBER: KapsoPhoneNumber = {
  phone_number_id: "555",
  customer_id: CUSTOMER,
  business_account_id: "waba-1",
  display_phone_number: "+972 50-000-0000",
  verified_name: "Acme",
  quality_rating: "GREEN",
  is_coexistence: false,
  status: "CONNECTED",
};

type PlatformCalls = Array<{ name: string; args: Array<unknown> }>;

/** The line row the handler writes, as far as these tests read it. */
type LineWrite = {
  tenant_id: string;
  instance_id: string;
  settings: Record<string, unknown>;
};

/** A Kapso platform that records its calls; `webhookFails` makes webhook creation throw. */
function fakePlatform(
  numbers: Array<KapsoPhoneNumber>,
  webhookFails = false,
): { platform: KapsoPlatform; calls: PlatformCalls } {
  const calls: PlatformCalls = [];
  const platform: KapsoPlatform = {
    findOrCreateCustomer(...args) {
      calls.push({ name: "findOrCreateCustomer", args });
      return Promise.resolve({ id: CUSTOMER, name: "Acme" });
    },
    createSetupLink(...args) {
      calls.push({ name: "createSetupLink", args });
      return Promise.resolve("https://app.kapso.ai/setup/abc");
    },
    customerPhoneNumbers(...args) {
      calls.push({ name: "customerPhoneNumbers", args });
      return Promise.resolve(numbers);
    },
    createMetaWebhook(...args) {
      calls.push({ name: "createMetaWebhook", args });
      return webhookFails
        ? Promise.reject(new KapsoApiError(422, "invalid"))
        : Promise.resolve("wh-1");
    },
  };
  return { platform, calls };
}

/** Calls the handler as a signed-in user with REST routes answered by `routes`. */
function connect(
  body: Record<string, unknown>,
  platform: KapsoPlatform,
  routes: Record<string, unknown> = {},
) {
  const request = new Request("http://functions.test/kapso-whatsapp-connect", {
    method: "POST",
    headers: {
      Authorization: "Bearer user-jwt",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ tenant_id: TENANT, ...body }),
  });
  return callServedHandler(
    (served) => handleKapsoConnect(served, testDeps(platform)),
    request,
    {
      "GET /auth/v1/user": { id: USER, aud: "authenticated" },
      "GET /tenant_users": [{ user_id: USER }],
      "POST /rpc/is_super_admin": false,
      "GET /tenants": [{ name: "Acme" }],
      ...routes,
    },
    {},
  );
}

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
        "https://aios.co.il/t/acme/whatsapp?kapso=connected",
        "https://aios.co.il/t/acme/whatsapp?kapso=failed",
      ],
    });
  },
);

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
    const inserted = rest.find(
      (call) => call.method === "POST" && call.path === "/tenant_integrations",
    )?.body as LineWrite;
    assertEquals(inserted.tenant_id, TENANT);
    assertEquals(inserted.instance_id, "555");
    assertEquals(inserted.settings.provider, "kapso");
    assertEquals(inserted.settings.waba_id, "waba-1");
    assertEquals(
      calls.find((call) => call.name === "createMetaWebhook")?.args,
      [
        "555",
        "http://supabase.test/functions/v1/meta-whatsapp-webhook",
        "hook-secret",
      ],
    );
    const updated = rest.find(
      (call) => call.method === "PATCH" && call.path === "/tenant_integrations",
    )?.body as LineWrite;
    assertEquals(updated.settings.kapso_webhook_id, "wh-1");
  },
);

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
        "GET /tenant_integrations": [
          { id: "line-9", tenant_id: "other-tenant", settings: {} },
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

/**
 * The handler's dependencies, built inside the call: supabase-js keeps the
 * fetch it sees when created, and callServedHandler swaps in its fake fetch
 * for the call only.
 */
function testDeps(platform: KapsoPlatform): KapsoConnectDeps {
  return {
    admin: createClient("http://supabase.test", "service-role-key", {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
    platform,
    webhookSecret: "hook-secret",
    supabaseUrl: "http://supabase.test",
    appUrl: "https://aios.co.il",
  };
}
