// Characterization of meta-whatsapp-warm's gate, line access and line setup
// (auto-reply, opt-in template): each response and every request is pinned in
// a snapshot, so a move-only refactor must leave them unchanged.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import { act, line, OTHER_TENANT, OWNER, run } from "./index.test-fixture.ts";
import {
  external,
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const URL = "http://fn.test/meta-whatsapp-warm";
const TOKEN = rest("GET", "meta_whatsapp_tokens", [{ access_token: "tok" }]);

Deno.test("meta-whatsapp-warm gate", async (t) => {
  await t.step("answers a preflight", async () => {
    await assertSnapshot(t, await run(new Request(URL, { method: "OPTIONS" })));
  });

  await t.step("refuses GET", async () => {
    await assertSnapshot(t, await run(new Request(URL)));
  });

  await t.step("refuses a call without a token", async () => {
    await assertSnapshot(
      t,
      await run(new Request(URL, { method: "POST", body: "{}" })),
    );
  });

  await t.step("requires action, tenant and line", async () => {
    await assertSnapshot(t, await act(""));
  });

  await t.step("refuses an unknown user", async () => {
    await assertSnapshot(
      t,
      await act("list_campaigns", {}, [
        external("/auth/v1/user", new Status(401, { msg: "bad jwt" })),
      ]),
    );
  });

  await t.step("refuses a non-member", async () => {
    await assertSnapshot(
      t,
      await act("list_campaigns", {}, [rest("GET", "tenant_users", [])]),
    );
  });

  await t.step("refuses another user's private line", async () => {
    await assertSnapshot(
      t,
      await act("list_campaigns", {}, [line({ user_id: OWNER })]),
    );
  });

  await t.step("lets a super admin manage any line", async () => {
    await assertSnapshot(
      t,
      await act("pause_campaign", { campaign_id: "c1" }, [
        rest("GET", "tenant_users", []),
        rest("POST", "rpc/is_super_admin", true),
        line({ user_id: OWNER }),
      ]),
    );
  });

  await t.step("uses a line shared from another org", async () => {
    await assertSnapshot(
      t,
      await act("list_campaigns", {}, [
        line({ user_id: OWNER, tenant_id: OTHER_TENANT }),
        rest("POST", "rpc/tenant_can_use_integration", true),
      ]),
    );
  });

  await t.step("refuses another org's line without a grant", async () => {
    await assertSnapshot(
      t,
      await act("list_campaigns", {}, [
        line({ tenant_id: OTHER_TENANT }),
        rest("POST", "rpc/tenant_can_use_integration", false),
      ]),
    );
  });

  await t.step("refuses an unsupported action", async () => {
    await assertSnapshot(t, [await act("explode"), await act("toString")]);
  });
});

Deno.test("meta-whatsapp-warm line setup", async (t) => {
  await t.step("turns the auto-reply on", async () => {
    await assertSnapshot(
      t,
      await act("configure_auto_reply", {
        thanks_text: "  תודה!  ",
        suppress_carmen: false,
      }),
    );
  });

  await t.step("lets only the owner configure an org line", async () => {
    await assertSnapshot(
      t,
      await act("configure_auto_reply", {}, [
        line({ user_id: OWNER, connection_visibility: "org" }),
      ]),
    );
  });

  await t.step("fails when the settings write fails", async () => {
    await assertSnapshot(
      t,
      await act("configure_auto_reply", { enabled: false }, [
        rest(
          "PATCH",
          "tenant_integrations",
          new Status(500, { message: "db down" }),
        ),
      ]),
    );
  });

  await t.step("needs the WABA id for the template", async () => {
    await assertSnapshot(
      t,
      await act("ensure_optin_template", {}, [line({ settings: {} })]),
    );
  });

  await t.step("needs the line's token for the template", async () => {
    await assertSnapshot(t, await act("ensure_optin_template"));
  });

  await t.step("finds an approved template", async () => {
    await assertSnapshot(
      t,
      await act("ensure_optin_template", {}, [
        TOKEN,
        external("message_templates", {
          data: [
            { id: "t1", name: "lead_optin_confirm_he", status: "APPROVED" },
          ],
        }),
      ]),
    );
  });

  await t.step("finds a pending template by its given name", async () => {
    await assertSnapshot(
      t,
      await act("ensure_optin_template", { template_name: "custom" }, [
        TOKEN,
        external("message_templates", {
          data: [{ id: "t2", name: "custom", status: "PENDING" }],
        }),
      ]),
    );
  });

  await t.step("submits a missing template", async () => {
    await assertSnapshot(
      t,
      await act("ensure_optin_template", {}, [
        TOKEN,
        (call) =>
          call.url.includes("message_templates")
            ? call.method === "GET"
              ? { data: [] }
              : { id: "t3", status: "PENDING", category: "UTILITY" }
            : undefined,
      ]),
    );
  });

  await t.step("reports Meta refusing the template", async () => {
    await assertSnapshot(
      t,
      await act("ensure_optin_template", {}, [
        TOKEN,
        (call) =>
          call.url.includes("message_templates")
            ? call.method === "GET"
              ? { data: [] }
              : new Status(400, {
                  error: { message: "bad", error_user_msg: "קטגוריה שגויה" },
                })
            : undefined,
      ]),
    );
  });
});
