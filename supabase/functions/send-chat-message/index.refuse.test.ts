// Characterization of send-chat-message's refusals. Each response and every
// request is pinned in a snapshot, so a move-only refactor must leave them
// unchanged.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  CLIENT,
  clientSend,
  contactRow,
  LEAD,
  MEMBER,
  send,
  SIGNED_IN,
  TEMPLATE,
} from "./index.test-fixture.ts";
import {
  external,
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

Deno.test("send-chat-message refusals", async (t) => {
  await t.step("answers a preflight", async () => {
    await assertSnapshot(t, await send([], { method: "OPTIONS" }));
  });

  await t.step("refuses a request without authorization", async () => {
    await assertSnapshot(t, await send([], { auth: null }));
  });

  await t.step("refuses a token that resolves no user", async () => {
    await assertSnapshot(
      t,
      await send([
        external("/auth/v1/user", new Status(401, { msg: "expired" })),
      ]),
    );
  });

  await t.step("refuses a body without a contact or text", async () => {
    await assertSnapshot(t, {
      noContact: await send([SIGNED_IN], { body: { message: "x" } }),
      noText: await send([SIGNED_IN], { body: { leadId: LEAD } }),
    });
  });

  await t.step("answers 500 on a body that is not JSON", async () => {
    await assertSnapshot(t, await send([SIGNED_IN], { body: "{" }));
  });

  await t.step("answers 404 for a missing client or lead", async () => {
    await assertSnapshot(t, {
      client: await send([SIGNED_IN]),
      lead: await send([SIGNED_IN], { body: { leadId: LEAD, message: "x" } }),
    });
  });

  await t.step("refuses a user outside the contact's tenant", async () => {
    await assertSnapshot(t, {
      none: await send([SIGNED_IN, contactRow("clients")]),
      error: await send([
        SIGNED_IN,
        contactRow("clients"),
        rest("GET", "tenant_users", new Status(500, { message: "x" })),
      ]),
    });
  });

  await t.step("refuses a contact without a ManyChat subscriber", async () => {
    await assertSnapshot(
      t,
      await send([SIGNED_IN, contactRow("clients", ""), MEMBER]),
    );
  });

  await t.step("refuses a missing or untriggered template", async () => {
    const body = { clientId: CLIENT, templateId: TEMPLATE };
    await assertSnapshot(t, {
      missing: await send(clientSend(), { body }),
      noTrigger: await send(
        clientSend(
          rest("GET", "manychat_templates", [
            { id: TEMPLATE, automation_trigger_name: null },
          ]),
        ),
        { body },
      ),
    });
  });

  await t.step("refuses a tenant without a ManyChat key", async () => {
    await assertSnapshot(t, {
      none: await send([SIGNED_IN, contactRow("clients"), MEMBER]),
      noKey: await send([
        SIGNED_IN,
        contactRow("clients"),
        MEMBER,
        rest("GET", "tenant_integrations", [{ api_key: null }]),
      ]),
    });
  });
});
