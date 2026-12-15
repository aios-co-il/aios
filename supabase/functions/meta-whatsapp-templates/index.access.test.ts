// Characterization of meta-whatsapp-templates' gate, line access, list and
// delete: each response and every request is pinned in a snapshot, so a
// move-only refactor must leave them unchanged.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  act,
  line,
  LINE,
  OTHER_TENANT,
  OWNER,
  run,
} from "./index.test-fixture.ts";
import {
  external,
  graph,
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const URL = "http://fn.test/meta-whatsapp-templates";
const META_ERROR = new Status(400, { error: { message: "nope", code: 100 } });

Deno.test("meta-whatsapp-templates gate", async (t) => {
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
      await act("list", {}, [external("/auth/v1/user", new Status(401))]),
    );
  });

  await t.step("requires tenant and line", async () => {
    await assertSnapshot(t, await act("list", { integration_id: 5 }));
  });

  await t.step("refuses an inactive line", async () => {
    await assertSnapshot(
      t,
      await act("list", {}, [line({ is_active: false })]),
    );
  });

  await t.step("refuses an unsupported action", async () => {
    await assertSnapshot(t, [await act("explode"), await act("toString")]);
  });
});

Deno.test("meta-whatsapp-templates access", async (t) => {
  const others = line({ user_id: OWNER });

  await t.step("lets a user with a line permission list", async () => {
    await assertSnapshot(
      t,
      await act(undefined, {}, [
        others,
        rest("GET", "integration_user_permissions", [
          { integration_id: LINE.id },
        ]),
        graph("GET", "waba-1/message_templates", { data: [] }),
      ]),
    );
  });

  await t.step("refuses another user's private line", async () => {
    await assertSnapshot(t, await act("list", {}, [others]));
  });

  await t.step("lets only the owner change templates", async () => {
    await assertSnapshot(
      t,
      await act("delete", { template_name: "x" }, [
        line({ user_id: OWNER, connection_visibility: "org" }),
      ]),
    );
  });

  await t.step("uses a line shared from another org", async () => {
    await assertSnapshot(
      t,
      await act("list", {}, [
        line({ user_id: OWNER, tenant_id: OTHER_TENANT }),
        rest("POST", "rpc/tenant_can_use_integration", true),
        graph("GET", "waba-1/message_templates", { data: [{ name: "a" }] }),
      ]),
    );
  });

  await t.step("refuses another org's line without a grant", async () => {
    await assertSnapshot(
      t,
      await act("list", {}, [
        line({ tenant_id: OTHER_TENANT }),
        rest("POST", "rpc/tenant_can_use_integration", false),
      ]),
    );
  });

  await t.step("fails when the grant check fails", async () => {
    await assertSnapshot(
      t,
      await act("list", {}, [
        line({ tenant_id: OTHER_TENANT }),
        rest(
          "POST",
          "rpc/tenant_can_use_integration",
          new Status(500, { message: "rpc down" }),
        ),
      ]),
    );
  });

  await t.step("needs the WABA id", async () => {
    await assertSnapshot(t, await act("list", {}, [line({ settings: {} })]));
  });

  await t.step("needs the line's token", async () => {
    await assertSnapshot(
      t,
      await act("list", {}, [rest("GET", "meta_whatsapp_tokens", [])]),
    );
  });

  await t.step("goes through Kapso for a Kapso line", async () => {
    await assertSnapshot(
      t,
      await act("list", {}, [
        rest("GET", "kapso_whatsapp_lines", [
          { phone_number_id: "ph-1", waba_id: "waba-1" },
        ]),
        graph(
          "GET",
          "waba-1/message_templates",
          { data: [] },
          "api.kapso.ai/meta/whatsapp/v24.0/",
        ),
      ]),
    );
  });
});

Deno.test("meta-whatsapp-templates list and delete", async (t) => {
  await t.step("follows pages until the last", async () => {
    let page = 0;
    await assertSnapshot(
      t,
      await act("list", {}, [
        graph("GET", "waba-1/message_templates", () => {
          page += 1;
          return page === 1
            ? {
                data: [{ name: "a" }],
                paging: { cursors: { after: "c1" }, next: "more" },
              }
            : { data: [{ name: "b" }], paging: { cursors: { after: "c2" } } };
        }),
      ]),
    );
  });

  await t.step("stops after 20 pages", async () => {
    await assertSnapshot(
      t,
      (
        await act("list", {}, [
          graph("GET", "waba-1/message_templates", {
            data: [{ name: "a" }],
            paging: { cursors: { after: "c" }, next: "more" },
          }),
        ])
      ).body,
    );
  });

  await t.step("passes Meta's refusal on", async () => {
    await assertSnapshot(
      t,
      await act("list", {}, [
        graph("GET", "waba-1/message_templates", META_ERROR),
      ]),
    );
  });

  await t.step("needs a valid name to delete", async () => {
    await assertSnapshot(t, await act("delete", { template_name: "Bad Name" }));
  });

  await t.step("deletes by name and id", async () => {
    await assertSnapshot(
      t,
      await act("delete", { template_name: "promo_1", template_id: "t-9" }, [
        graph("DELETE", "waba-1/message_templates", { success: true }),
      ]),
    );
  });

  await t.step("passes a refused delete on", async () => {
    await assertSnapshot(
      t,
      await act("delete", { template_name: "promo_1" }, [
        graph("DELETE", "waba-1/message_templates", META_ERROR),
      ]),
    );
  });
});
