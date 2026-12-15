// Characterization of meta-whatsapp-auth's connect paths (Embedded Signup
// "complete", list_assets, connect_manual): each response and every request is
// pinned in a snapshot, so a move-only refactor must leave them unchanged.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import { act, OTHER_TENANT, TENANT } from "./index.test-fixture.ts";
import {
  graph,
  rest,
  Status,
  type Call,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const SESSION = {
  session_info: {
    waba_id: "waba-1",
    phone_number_id: "ph-1",
    business_id: "biz-1",
  },
};

/** The OAuth endpoint: each code exchange answers the next of `answers`. */
function oauth(...answers: Array<unknown>): Route {
  let at = 0;
  return graph(
    "GET",
    "oauth/access_token",
    () => answers[Math.min(at++, answers.length - 1)],
  );
}

/** debug_token for a token of `type` with WhatsApp scopes on `wabas`. */
function debugToken(
  type: string,
  wabas: Array<string> = [],
  scopes = ["whatsapp_business_management"],
): Route {
  return graph("GET", "debug_token", {
    data: {
      type,
      scopes,
      granular_scopes: [
        { scope: "whatsapp_business_management", target_ids: wabas },
      ],
    },
  });
}

/** The WABA's numbers. */
function phones(...rows: Array<Record<string, unknown>>): Route {
  return graph("GET", "waba-1/phone_numbers", {
    data: rows.map((row) => ({
      id: "ph-1",
      display_phone_number: "972500000001",
      verified_name: "Acme",
      ...row,
    })),
  });
}

const SUBSCRIBE = graph("POST", "waba-1/subscribed_apps", { success: true });

Deno.test("meta-whatsapp-auth complete", async (t) => {
  await t.step("needs a code or a token", async () => {
    await assertSnapshot(t, await act("complete", { code: "cb=f123" }));
  });

  await t.step("explains a refused code", async () => {
    await assertSnapshot(
      t,
      await act(
        "complete",
        { code: "c1", redirect_uri: "https://aios.co.il/x" },
        [
          oauth(
            new Status(400, { error: { message: "bad redirect" } }),
            new Status(400, {
              error: {
                message: "This code has been used",
                error_subcode: 36008,
              },
            }),
          ),
        ],
      ),
    );
  });

  await t.step("asks for a PIN for an on-premise number", async () => {
    await assertSnapshot(
      t,
      await act("complete", { code: "c1", ...SESSION }, [
        oauth(new Status(400, { error: { message: "redirect" } }), {
          access_token: "biz-token",
        }),
        debugToken("SYSTEM_USER"),
        SUBSCRIBE,
        phones({ platform_type: "ON_PREMISE" }),
      ]),
    );
  });

  await t.step("connects a Cloud API number", async () => {
    await assertSnapshot(
      t,
      await act("complete", { code: "c1", ...SESSION }, [
        oauth({ access_token: "biz-token" }),
        debugToken("SYSTEM_USER"),
        SUBSCRIBE,
        phones(
          { platform_type: "CLOUD_API" },
          { id: "ph-2", platform_type: "CLOUD_API" },
        ),
        rest("POST", "tenant_integrations", [{ id: "line-new" }]),
      ]),
    );
  });

  await t.step(
    "connects a coexistence number with a long-lived token",
    async () => {
      await assertSnapshot(
        t,
        await act(
          "complete",
          {
            access_token: " user-token ",
            session_event: "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING",
            pin: "123456",
            ...SESSION,
          },
          [
            oauth({ access_token: "long-token" }),
            debugToken("USER"),
            SUBSCRIBE,
            phones({ platform_type: "ON_PREMISE", is_on_biz_app: true }),
            graph(
              "POST",
              "ph-1/register",
              new Status(400, { error: { message: "already registered" } }),
            ),
            graph("POST", "ph-1/smb_app_data", (c: Call) =>
              (c.body as { sync_type: string }).sync_type === "history"
                ? new Status(400, { error: { message: "too soon" } })
                : { request_id: "sync-1" },
            ),
            rest("GET", "tenant_integrations", [
              { id: "line-old", tenant_id: TENANT },
            ]),
            rest("PATCH", "tenant_integrations", [{ id: "line-old" }]),
          ],
        ),
      );
    },
  );

  await t.step(
    "refuses a coexistence finish Meta did not confirm",
    async () => {
      await assertSnapshot(
        t,
        await act(
          "complete",
          {
            access_token: "t",
            session_event: "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING",
            ...SESSION,
          },
          [
            oauth(new Status(400)),
            debugToken("USER"),
            SUBSCRIBE,
            phones({ platform_type: "CLOUD_API" }),
          ],
        ),
      );
    },
  );

  await t.step("refuses a number of another org", async () => {
    await assertSnapshot(
      t,
      await act("complete", { code: "c1", ...SESSION }, [
        oauth({ access_token: "biz-token" }),
        debugToken("SYSTEM_USER"),
        SUBSCRIBE,
        phones({ platform_type: "CLOUD_API" }),
        rest("GET", "tenant_integrations", [
          { id: "line-x", tenant_id: OTHER_TENANT },
        ]),
      ]),
    );
  });

  await t.step(
    "removes a new line when its token cannot be saved",
    async () => {
      await assertSnapshot(
        t,
        await act("complete", { code: "c1", ...SESSION }, [
          oauth({ access_token: "biz-token" }),
          debugToken("SYSTEM_USER"),
          SUBSCRIBE,
          phones({ platform_type: "CLOUD_API" }),
          rest("POST", "tenant_integrations", [{ id: "line-new" }]),
          rest(
            "POST",
            "meta_whatsapp_tokens",
            new Status(500, { message: "db down" }),
          ),
        ]),
      );
    },
  );

  await t.step("fails when no selected number is returned", async () => {
    await assertSnapshot(
      t,
      await act(
        "complete",
        {
          code: "c1",
          phone_number_ids: ["ph-9", 5],
          session_info: { waba_id: "waba-1" },
        },
        [
          oauth({ access_token: "biz-token" }),
          debugToken("SYSTEM_USER", ["waba-1"]),
          SUBSCRIBE,
          phones({ platform_type: "CLOUD_API" }),
        ],
      ),
    );
  });
});
