// Characterization of broadcast-dispatch's per-recipient sends: email,
// groups and contacts on Manus and Green API, with and without media. Each
// request is pinned in a snapshot, so a move-only refactor must leave them
// unchanged.
// Update with: deno test -A --no-check <this file> -- --update
import { assertObjectMatch, assertStringIncludes } from "jsr:@std/assert@1";
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import { broadcast, dispatch, queue, working } from "./index.test-fixture.ts";
import {
  external,
  rest,
  Status,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const GREEN_LINE = rest("GET", "tenant_integrations", [
  {
    api_key: "green-token",
    settings: { instance_id: "1101", country_code: "972" },
  },
]);
const GROUP = {
  id: "r1",
  entity_type: "wa_group",
  entity_id: "g-1",
  phone: "120363000000000001@g.us",
};
const CONTACT = {
  id: "r1",
  entity_type: "client",
  entity_id: "cl-1",
  phone: "052-111-1111",
  contact_name: "Dana",
};

/** One run sending `recipient` of a broadcast with `overrides`. */
async function sendTo(
  overrides: Record<string, unknown>,
  recipient: Record<string, unknown>,
  routes: Array<Route> = [],
) {
  const run = await dispatch([
    ...routes,
    ...working(broadcast(overrides)),
    queue(recipient),
  ]);
  // The run's bookkeeping is pinned by index.run.test.ts; keep the send.
  return run.calls.filter(
    (call) =>
      !/broadcasts|broadcast_recipients\?select|tenants|tenant_settings|rpc\/(broadcast_dispatch|claim_broadcast|reserve_line)/.test(
        call.url,
      ),
  );
}

Deno.test("broadcast-dispatch email", async (t) => {
  await t.step("fails a recipient without an address", async () => {
    await assertSnapshot(
      t,
      await sendTo({ channel: "email" }, { id: "r1", entity_type: "lead" }),
    );
  });

  await t.step(
    "sends through Resend with the unsubscribe headers",
    async () => {
      await assertSnapshot(
        t,
        await sendTo(
          {
            channel: "email",
            subject: "Hi {{name}}",
            body_html: "<p>שלום {{name}}</p>",
            html_mode: true,
            from_email: "news@aios.co.il",
            from_name: "AIOS",
            reply_to: "",
          },
          {
            id: "r1",
            entity_type: "lead",
            email: "dana@example.com",
            contact_name: "Dana",
          },
          [external("send-resend-email", { id: "em-1" })],
        ),
      );
    },
  );

  await t.step("sends an automation's follow-up as written", async () => {
    const calls = await sendTo(
      {
        channel: "email",
        body_html: "<p>שלום {{name}}</p>",
        html_mode: true,
        origin: "automation",
        audience_filter: {},
      },
      { ...CONTACT, email: "dana@example.com" },
      [external("send-resend-email", { id: "em-1" })],
    );
    const send = calls.find((c) => c.url.includes("send-resend-email"));
    const body = send?.body as Record<string, unknown>;
    assertObjectMatch(body, { html: "<p>שלום Dana</p>" });
    assertStringIncludes(JSON.stringify(body.headers), "List-Unsubscribe");
  });
});

Deno.test("broadcast-dispatch groups", async (t) => {
  await t.step("needs the sender", async () => {
    await assertSnapshot(t, await sendTo({ created_by: null }, GROUP));
  });

  await t.step("needs the group id", async () => {
    await assertSnapshot(t, await sendTo({}, { ...GROUP, entity_id: null }));
  });

  await t.step("sends Manus text and media", async () => {
    await assertSnapshot(t, [
      await sendTo({ provider: "manus_wa" }, GROUP, [
        external("send-manus-wa-message", { messageId: "m-1" }),
      ]),
      await sendTo(
        { provider: "manus_wa", media_url: "https://cdn.test/a.jpg" },
        GROUP,
        [external("send-manus-wa-file", new Status(500, { error: "no" }))],
      ),
    ]);
  });

  await t.step("sends Green text", async () => {
    await assertSnapshot(
      t,
      await sendTo({}, GROUP, [
        external("send-green-api-message", { messageId: "m-1" }),
      ]),
    );
  });

  await t.step("sends a Green image straight to Green API", async () => {
    await assertSnapshot(
      t,
      await sendTo({ media_url: "https://cdn.test/a.jpg" }, GROUP, [
        GREEN_LINE,
        external("api.green-api.com", { idMessage: "g-1" }),
        rest(
          "POST",
          "chat_messages",
          new Status(500, { message: "insert failed" }),
        ),
      ]),
    );
  });

  await t.step("refuses a Green image without chat id or line", async () => {
    await assertSnapshot(t, [
      await sendTo(
        { media_url: "https://cdn.test/a.jpg" },
        { ...GROUP, phone: null },
      ),
      await sendTo({ media_url: "https://cdn.test/a.jpg" }, GROUP),
    ]);
  });

  await t.step("reports a thrown send", async () => {
    await assertSnapshot(
      t,
      await sendTo({}, GROUP, [
        external("send-green-api-message", "not json at all"),
      ]),
    );
  });
});

Deno.test("broadcast-dispatch contacts", async (t) => {
  await t.step("needs the sender and phone", async () => {
    await assertSnapshot(t, [
      await sendTo({ created_by: null }, CONTACT),
      await sendTo({}, { ...CONTACT, phone: null }),
    ]);
  });

  await t.step(
    "sends Manus text and media stamped with the client",
    async () => {
      await assertSnapshot(t, [
        await sendTo({ provider: "manus_wa" }, CONTACT, [
          external("send-manus-wa-message", { messageId: "m-1" }),
        ]),
        await sendTo(
          { provider: "manus_wa", media_url: "https://cdn.test/a.jpg" },
          CONTACT,
          [external("send-manus-wa-file", { messageId: "m-2" })],
        ),
      ]);
    },
  );

  await t.step(
    "asks for a reply instead of the link when the tenant chose it",
    async () => {
      const calls = await sendTo({ provider: "manus_wa" }, CONTACT, [
        rest("GET", "tenant_settings", [{ setting_value: { mode: "reply" } }]),
        external("send-manus-wa-message", { messageId: "m-1" }),
      ]);
      const send = calls.find((c) => c.url.includes("send-manus-wa-message"));
      assertObjectMatch(send?.body as Record<string, unknown>, {
        message: "שלום Dana\n\nלהסרה מרשימת הדיוור השיבו: הסר",
      });
    },
  );

  await t.step("keeps the link when the setting can't be read", async () => {
    const calls = await sendTo({ provider: "manus_wa" }, CONTACT, [
      rest("GET", "tenant_settings", new Status(500, { message: "down" })),
      external("send-manus-wa-message", { messageId: "m-1" }),
    ]);
    const send = calls.find((c) => c.url.includes("send-manus-wa-message"));
    assertStringIncludes(
      String((send?.body as Record<string, unknown>).message),
      "https://app.test/unsubscribe/acme?r=r1",
    );
  });

  await t.step("sends an automation's follow-up as written", async () => {
    const followUp = { origin: "automation", audience_filter: {} };
    const calls = await sendTo({ provider: "manus_wa", ...followUp }, CONTACT, [
      external("send-manus-wa-message", { messageId: "m-1" }),
    ]);
    const send = calls.find((c) => c.url.includes("send-manus-wa-message"));
    assertObjectMatch(send?.body as Record<string, unknown>, {
      message: "שלום Dana",
    });
  });

  await t.step("finds a manual recipient's client by phone", async () => {
    await assertSnapshot(
      t,
      await sendTo(
        {},
        { id: "r1", entity_type: "manual", phone: "0521111111" },
        [
          rest("POST", "rpc/find_phone_owner", [{ client_id: "cl-9" }]),
          external("send-green-api-message", { messageId: "m-1" }),
        ],
      ),
    );
  });

  await t.step("sends a Green image straight to Green API", async () => {
    await assertSnapshot(t, [
      await sendTo({ media_url: "https://cdn.test/a.jpg" }, CONTACT, [
        GREEN_LINE,
        external("api.green-api.com", { idMessage: "g-1" }),
      ]),
      await sendTo(
        { media_url: "https://cdn.test/a.jpg" },
        { ...CONTACT, phone: "00447700900123" },
        [
          rest("GET", "tenant_integrations", [
            {
              api_key: "t",
              settings: { instance_id: "1", default_country_code: "44" },
            },
          ]),
          external("api.green-api.com", new Status(400, { message: "bad" })),
        ],
      ),
      await sendTo({ media_url: "https://cdn.test/a.jpg" }, CONTACT),
    ]);
  });
});
