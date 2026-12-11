// Characterization of manychat-webhook: the signature check, the payload
// checks, how it finds the contact, and the saved chat row. Each response
// and every request is pinned in a snapshot.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import { CLIENT, event, LEAD, send, TENANT } from "./recorded.test-fixture.ts";
import {
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const KNOWN = rest(
  "GET",
  "clients",
  [{ id: CLIENT, tenant_id: TENANT, name: "לקוח", phone: "0501234567" }],
  (call) => call.url.includes("manychat_subscriber_id=eq."),
);
const BY_PHONE = rest(
  "GET",
  "clients",
  [{ id: CLIENT, tenant_id: TENANT, name: "לקוח", phone: "0501234567" }],
  (call) => call.url.includes("or="),
);
const LEAD_BY_PHONE = rest(
  "GET",
  "leads",
  [{ id: LEAD, tenant_id: TENANT, company_name: "ליד", phone: "0501234567" }],
  (call) => call.url.includes("or="),
);

Deno.test("manychat-webhook request checks", async (t) => {
  await t.step("answers the preflight", async () => {
    await assertSnapshot(t, await send([], { method: "OPTIONS" }));
  });

  await t.step("refuses a wrong signature", async () => {
    await assertSnapshot(t, await send([], { signature: "00ff" }));
  });

  await t.step("refuses a missing signature", async () => {
    await assertSnapshot(t, await send([], { signature: null }));
  });

  await t.step("accepts a sha256= prefixed signature", async () => {
    const body = JSON.stringify(event());
    const { signature } = await import("./recorded.test-fixture.ts");
    await assertSnapshot(
      t,
      await send([KNOWN], {
        body,
        signature: `sha256=${await signature(body)}`,
      }),
    );
  });

  await t.step("refuses a body that is not JSON", async () => {
    // The parser's message varies by runtime, so its text is not pinned.
    const run = await send([], { body: "not json" });
    const body = run.body as Record<string, unknown>;
    await assertSnapshot(t, {
      status: run.status,
      keys: Object.keys(body),
      received: body.received,
      calls: run.calls,
    });
  });

  await t.step("refuses a payload without a subscriber id", async () => {
    await assertSnapshot(
      t,
      await send([], { body: { message: { text: "x" } } }),
    );
  });

  await t.step(
    "accepts an unsigned request when no secret is set",
    async () => {
      await assertSnapshot(
        t,
        await send([KNOWN], { secret: null, signature: null }),
      );
    },
  );

  await t.step("refuses a wrong signature of the right length", async () => {
    await assertSnapshot(t, await send([], { signature: "a".repeat(64) }));
  });

  await t.step("echoes at most 100 characters of a bad body", async () => {
    const run = await send([], { body: "x".repeat(150) });
    const body = run.body as Record<string, unknown>;
    await assertSnapshot(t, { status: run.status, received: body.received });
  });
});

Deno.test("manychat-webhook contact lookup", async (t) => {
  await t.step("saves an inbound message of a known subscriber", async () => {
    await assertSnapshot(t, await send([KNOWN]));
  });

  await t.step("links a client found by phone", async () => {
    await assertSnapshot(t, await send([BY_PHONE]));
  });

  await t.step("links a lead found by phone, saving nothing", async () => {
    await assertSnapshot(t, await send([LEAD_BY_PHONE]));
  });

  await t.step("answers not found without a phone", async () => {
    await assertSnapshot(
      t,
      await send([], { body: event({ subscriber: { id: "sub-1" } }) }),
    );
  });

  await t.step("takes the phone from full_contact first", async () => {
    await assertSnapshot(
      t,
      await send([BY_PHONE], {
        body: event({
          subscriber: {
            id: "sub-1",
            full_contact: { whatsapp_phone: "0521112222" },
            phone: "0533333333",
          },
        }),
      }),
    );
  });

  await t.step("takes the payload's phone last", async () => {
    await assertSnapshot(
      t,
      await send([BY_PHONE], {
        body: {
          ...event({ subscriber: { id: "sub-1" } }),
          phone: "972541234567",
        },
      }),
    );
  });

  await t.step("still saves when linking the client fails", async () => {
    await assertSnapshot(
      t,
      await send([
        rest("PATCH", "clients", new Status(500, { message: "x" })),
        BY_PHONE,
      ]),
    );
  });
});

Deno.test("manychat-webhook saved message", async (t) => {
  await t.step("saves an agent reply as outbound", async () => {
    await assertSnapshot(
      t,
      await send([KNOWN], { body: event({ event_type: "agent_reply" }) }),
    );
  });

  await t.step("reads the type field as the event", async () => {
    await assertSnapshot(
      t,
      await send([KNOWN], { body: event({ type: "template_sent" }) }),
    );
  });

  await t.step("describes a message without text", async () => {
    await assertSnapshot(
      t,
      await send([KNOWN], {
        body: event({ message: { type: "image" }, channel: "instagram" }),
      }),
    );
  });

  await t.step("saves an empty text without a message", async () => {
    await assertSnapshot(
      t,
      await send([KNOWN], { body: event({ message: undefined }) }),
    );
  });

  await t.step("answers 500 when the save fails", async () => {
    await assertSnapshot(
      t,
      await send([
        rest("POST", "chat_messages", new Status(500, { message: "db" })),
        KNOWN,
      ]),
    );
  });

  await t.step("reads a failed lookup as not found", async () => {
    await assertSnapshot(
      t,
      await send([
        () => {
          throw new TypeError("connection reset");
        },
      ]),
    );
  });
});
