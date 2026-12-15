// Characterization of meta-whatsapp-auth's list_assets and connect_manual,
// including the WABA discovery routes: each response and every request is
// pinned in a snapshot, so a move-only refactor must leave them unchanged.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import { act } from "./index.test-fixture.ts";
import {
  graph,
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const SAVED = rest("GET", "meta_whatsapp_tenant_credentials", [
  { access_token: "saved-token" },
]);
const DENIED = new Status(400, { error: { message: "denied" } });

/** debug_token for a token of `type` with no scoped WABAs. */
function debugToken(type: string, scopes: Array<string>) {
  return graph("GET", "debug_token", {
    data: { type, scopes, granular_scopes: [] },
  });
}

Deno.test("meta-whatsapp-auth list_assets", async (t) => {
  await t.step("needs a saved token", async () => {
    await assertSnapshot(t, await act("list_assets"));
  });

  await t.step("fails when the saved token cannot be read", async () => {
    await assertSnapshot(
      t,
      await act("list_assets", {}, [
        rest(
          "GET",
          "meta_whatsapp_tenant_credentials",
          new Status(500, { message: "db down" }),
        ),
      ]),
    );
  });

  await t.step(
    "lists known and discovered accounts with the saved token",
    async () => {
      await assertSnapshot(
        t,
        await act("list_assets", { business_id: "biz-1" }, [
          SAVED,
          graph("GET", "debug_token", DENIED),
          rest("GET", "tenant_integrations", [
            { settings: { waba_id: "waba-known" } },
            { settings: {} },
          ]),
          graph("GET", "biz-1/owned_whatsapp_business_accounts", {
            data: [{ id: "waba-1" }],
          }),
          graph("GET", "biz-1/client_whatsapp_business_accounts", DENIED),
          graph("GET", "waba-1?fields", { id: "waba-1", name: "Acme WABA" }),
          graph("GET", "waba-1/phone_numbers", {
            data: [
              {
                id: "ph-1",
                display_phone_number: "972500000001",
                platform_type: "CLOUD_API",
              },
            ],
          }),
          graph("GET", "waba-1/subscribed_apps", {
            data: [
              { whatsapp_business_api_data: { id: "app-9", name: "ManyChat" } },
              { id: "app-1" },
            ],
          }),
          graph("GET", "waba-known?fields", DENIED),
          graph("GET", "waba-known/phone_numbers", DENIED),
        ]),
      );
    },
  );
});

Deno.test("meta-whatsapp-auth connect_manual", async (t) => {
  await t.step("reports no account after every discovery route", async () => {
    await assertSnapshot(
      t,
      await act("connect_manual", { access_token: "sys-token" }, [
        debugToken("SYSTEM_USER", ["whatsapp_business_messaging"]),
        graph("GET", "me/businesses", DENIED),
        graph("GET", "me?fields", { id: "su-1" }),
        graph("GET", "su-1/assigned_whatsapp_business_accounts", { data: [] }),
        graph("GET", "su-1/businesses", { data: [{ id: "biz-2" }] }),
        graph("GET", "biz-2/", { data: [] }),
      ]),
    );
  });

  await t.step("explains missing WhatsApp scopes", async () => {
    await assertSnapshot(
      t,
      await act("connect_manual", { access_token: "sys-token" }, [
        debugToken("SYSTEM_USER", []),
        graph("GET", "me", DENIED),
      ]),
    );
  });

  await t.step("extends a user token and connects the given WABA", async () => {
    await assertSnapshot(
      t,
      await act(
        "connect_manual",
        {
          access_token: "user-token",
          waba_id: " waba-1 ",
          phone_number_id: "ph-1",
        },
        [
          debugToken("USER", ["business_management"]),
          graph("GET", "oauth/access_token", { access_token: "long-token" }),
          graph("POST", "waba-1/subscribed_apps", { success: true }),
          graph("GET", "waba-1/phone_numbers", {
            data: [{ id: "ph-1", platform_type: "CLOUD_API" }],
          }),
          rest("POST", "tenant_integrations", [{ id: "line-new" }]),
        ],
      ),
    );
  });

  await t.step("fails on an account with no numbers", async () => {
    await assertSnapshot(
      t,
      await act(
        "connect_manual",
        { access_token: "sys-token", waba_id: "waba-1" },
        [
          debugToken("SYSTEM_USER", []),
          graph("POST", "waba-1/subscribed_apps", { success: true }),
          graph("GET", "waba-1/phone_numbers", { data: [] }),
        ],
      ),
    );
  });
});
