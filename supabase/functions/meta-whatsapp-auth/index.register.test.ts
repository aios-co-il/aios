// Characterization of meta-whatsapp-auth's register_cloud_api: each response
// and every request is pinned in a snapshot, so a move-only refactor must
// leave them unchanged.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import { act, LINE_ID, OWNER, USER } from "./index.test-fixture.ts";
import {
  graph,
  rest,
  Status,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const REGISTER = { integration_id: LINE_ID, pin: "12-34-56" };
const TOKEN = rest("GET", "meta_whatsapp_tokens", [
  { access_token: "line-token" },
]);

/** The caller's line with its number. */
function line(overrides: Record<string, unknown> = {}): Route {
  return rest("GET", "tenant_integrations", [
    {
      id: LINE_ID,
      user_id: USER,
      is_active: true,
      settings: { phone_number_id: "ph-1", waba_id: "waba-1" },
      ...overrides,
    },
  ]);
}

/** The number's state on Meta: `before` until registered, then `after`. */
function phone(before: Record<string, unknown>, after = before): Route {
  let reads = 0;
  return graph("GET", "ph-1?fields", () => {
    reads += 1;
    return {
      id: "ph-1",
      display_phone_number: "972500000001",
      ...(reads === 1 ? before : after),
    };
  });
}

/** Meta refusing the registration with `error`. */
function refuse(error: Record<string, unknown>): Route {
  return graph("POST", "ph-1/register", new Status(400, { error }));
}

Deno.test("meta-whatsapp-auth register_cloud_api", async (t) => {
  await t.step("needs the line", async () => {
    await assertSnapshot(t, await act("register_cloud_api", { pin: "123456" }));
  });

  await t.step("needs a six-digit PIN", async () => {
    await assertSnapshot(
      t,
      await act("register_cloud_api", { integration_id: LINE_ID, pin: "12" }),
    );
  });

  await t.step("refuses another user's line", async () => {
    await assertSnapshot(
      t,
      await act("register_cloud_api", REGISTER, [line({ user_id: OWNER })]),
    );
  });

  await t.step("needs the number id", async () => {
    await assertSnapshot(
      t,
      await act("register_cloud_api", REGISTER, [line({ settings: {} })]),
    );
  });

  await t.step("needs the line's token", async () => {
    await assertSnapshot(
      t,
      await act("register_cloud_api", REGISTER, [line()]),
    );
  });

  await t.step("refuses a number still on the Business app", async () => {
    await assertSnapshot(
      t,
      await act("register_cloud_api", REGISTER, [
        line(),
        TOKEN,
        phone({ platform_type: "on_premise", is_on_biz_app: true }),
      ]),
    );
  });

  await t.step("registers an on-premise number", async () => {
    await assertSnapshot(
      t,
      await act("register_cloud_api", REGISTER, [
        line(),
        TOKEN,
        phone(
          { platform_type: "ON_PREMISE" },
          {
            platform_type: "CLOUD_API",
            verified_name: "Acme",
            quality_rating: "GREEN",
          },
        ),
        graph("POST", "ph-1/register", { success: true }),
      ]),
    );
  });

  await t.step(
    "keeps the settings of a number already on Cloud API",
    async () => {
      await assertSnapshot(
        t,
        await act("register_cloud_api", REGISTER, [
          line({ settings: { phone_number_id: "ph-1", verified_name: "Old" } }),
          TOKEN,
          phone({ platform_type: "CLOUD_API" }),
        ]),
      );
    },
  );

  await t.step("explains Meta's SMB refusal", async () => {
    await assertSnapshot(
      t,
      await act("register_cloud_api", REGISTER, [
        line(),
        TOKEN,
        phone({ platform_type: "ON_PREMISE" }),
        refuse({ message: "Registration not available for SMB numbers" }),
      ]),
    );
  });

  await t.step("hints at a wrong PIN", async () => {
    await assertSnapshot(
      t,
      await act("register_cloud_api", REGISTER, [
        line(),
        TOKEN,
        phone({ platform_type: "ON_PREMISE" }),
        refuse({ message: "PIN mismatch", error_subcode: 133005 }),
      ]),
    );
  });

  await t.step("hints at the PIN's source", async () => {
    await assertSnapshot(
      t,
      await act("register_cloud_api", REGISTER, [
        line(),
        TOKEN,
        phone({ platform_type: "ON_PREMISE" }),
        refuse({ message: "Rate limited" }),
      ]),
    );
  });

  await t.step("treats an already registered number as done", async () => {
    await assertSnapshot(
      t,
      await act("register_cloud_api", REGISTER, [
        line(),
        TOKEN,
        phone({ platform_type: "ON_PREMISE" }, { platform_type: "ON_PREMISE" }),
        refuse({ error_user_msg: "Number already registered" }),
      ]),
    );
  });

  await t.step("fails when the settings write fails", async () => {
    await assertSnapshot(
      t,
      await act("register_cloud_api", REGISTER, [
        line(),
        TOKEN,
        phone({ platform_type: "CLOUD_API" }),
        rest(
          "PATCH",
          "tenant_integrations",
          new Status(500, { message: "db down" }),
        ),
      ]),
    );
  });
});
