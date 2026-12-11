// Characterization of meta-whatsapp-auth's gate, config, diagnose and
// disconnect: each response and every request is pinned in a snapshot, so a
// move-only refactor must leave them unchanged.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  act,
  graph,
  LINE_ID,
  OWNER,
  run,
  without,
} from "./index.test-fixture.ts";
import {
  external,
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const URL = "http://fn.test/meta-whatsapp-auth";
const META_ERROR = new Status(400, { error: { message: "nope" } });

Deno.test("meta-whatsapp-auth gate", async (t) => {
  await t.step("answers a preflight", async () => {
    await assertSnapshot(t, await run(new Request(URL, { method: "OPTIONS" })));
  });

  await t.step("refuses GET", async () => {
    await assertSnapshot(t, await run(new Request(URL)));
  });

  await t.step("refuses a call without a token", async () => {
    await assertSnapshot(t, await run(new Request(URL, { method: "POST" })));
  });

  await t.step("refuses an unknown user", async () => {
    await assertSnapshot(
      t,
      await act("config", {}, [external("/auth/v1/user", new Status(401))]),
    );
  });

  await t.step("requires the tenant", async () => {
    await assertSnapshot(t, await act("config", { tenant_id: 7 }));
  });

  await t.step("refuses a non-member", async () => {
    await assertSnapshot(
      t,
      await act("config", {}, [rest("GET", "tenant_users", [])]),
    );
  });

  await t.step("refuses an unsupported action", async () => {
    await assertSnapshot(t, await act("explode"));
  });

  await t.step("refuses an empty or inherited action name", async () => {
    await assertSnapshot(t, [await act(""), await act("toString")]);
  });

  await t.step("needs the app secret to connect", async () => {
    await assertSnapshot(
      t,
      await without("META_APP_SECRET", () => act("list_assets")),
    );
  });
});

Deno.test("meta-whatsapp-auth config and diagnose", async (t) => {
  await t.step("defaults to config, with the saved token", async () => {
    await assertSnapshot(
      t,
      await act(undefined, {}, [
        rest("GET", "meta_whatsapp_tenant_credentials", [
          { api_token_last_4: "abcd", updated_at: "2026-01-01T00:00:00Z" },
        ]),
      ]),
    );
  });

  await t.step("reports a missing signup configuration", async () => {
    await assertSnapshot(
      t,
      await without("META_WHATSAPP_CONFIG_ID", () => act("config")),
    );
  });

  await t.step("diagnoses the configuration and webhooks", async () => {
    await assertSnapshot(
      t,
      await act("diagnose", {}, [
        graph("GET", "config-1?fields", { id: "config-1", name: "WA signup" }),
        graph("GET", "config-1", META_ERROR),
        graph("GET", "app-1/subscriptions", {
          data: [
            {
              object: "whatsapp_business_account",
              fields: [{ name: "messages" }],
            },
          ],
        }),
      ]),
    );
  });

  await t.step("reports Meta refusing both reads", async () => {
    await assertSnapshot(
      t,
      await act("diagnose", {}, [graph("GET", "", META_ERROR)]),
    );
  });

  await t.step("needs the app secret to diagnose", async () => {
    await assertSnapshot(
      t,
      await without("META_APP_SECRET", () => act("diagnose")),
    );
  });
});

Deno.test("meta-whatsapp-auth disconnect", async (t) => {
  const mine = rest("GET", "tenant_integrations", [
    { id: LINE_ID, user_id: "33333333-3333-4333-8333-333333333333" },
  ]);

  await t.step("needs the line", async () => {
    await assertSnapshot(t, await act("disconnect"));
  });

  await t.step("refuses another user's line", async () => {
    await assertSnapshot(
      t,
      await act("disconnect", { integration_id: LINE_ID }, [
        rest("GET", "tenant_integrations", [{ id: LINE_ID, user_id: OWNER }]),
      ]),
    );
  });

  await t.step("deletes the caller's line", async () => {
    await assertSnapshot(
      t,
      await act("disconnect", { integration_id: LINE_ID }, [mine]),
    );
  });

  await t.step("fails when the delete fails", async () => {
    await assertSnapshot(
      t,
      await act("disconnect", { integration_id: LINE_ID }, [
        mine,
        rest(
          "DELETE",
          "tenant_integrations",
          new Status(500, { message: "db down" }),
        ),
      ]),
    );
  });
});
