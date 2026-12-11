// Characterization of manus-wa-webhook before a message is handled: request
// decoding, the line lookup, the secret check and delivery receipts. Each
// response and every request the handler sends is pinned in a snapshot.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import { INSTANCE, LINE, byUrl, run, type Sent } from "./index.test-fixture.ts";
import {
  Status,
  rest,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const ACK = { event: "message_ack", instanceId: INSTANCE, messageId: "OUT-1" };

const SCENARIOS: Array<[string, Sent]> = [
  ["answers a CORS preflight", { payload: null, method: "OPTIONS" }],
  ["acks a body that is not an object", { payload: [1, 2] }],
  [
    "refuses a call without an instance",
    { payload: { event: "message", from: "1@c.us" } },
  ],
  [
    "takes the instance from the header",
    {
      payload: { event: "ping" },
      headers: { "x-wa-gateway-instance": INSTANCE },
    },
  ],
  [
    "takes the instance from the query",
    { payload: { event: "ping" }, query: `?instanceId=${INSTANCE}` },
  ],
  [
    "answers 404 for an unknown line",
    { payload: { event: "message", instanceId: "nope", from: "1@c.us" } },
  ],
  [
    "adopts the first secret of a line without one",
    {
      payload: { event: "ping", instanceId: INSTANCE },
      routes: [
        unsecuredLine({ instance_id: INSTANCE, phone_number: "972500000001" }),
      ],
    },
  ],
  [
    "records a secret mismatch and acks",
    {
      payload: { event: "message", instanceId: INSTANCE, from: "1@c.us" },
      headers: { "x-wa-gateway-secret": "wrong" },
    },
  ],
  [
    "takes the secret from the body and clears a stored mismatch",
    {
      payload: {
        data: { event: "ping", instanceId: INSTANCE, secret: "line-secret" },
      },
      headers: { "x-wa-gateway-secret": "" },
      routes: [
        unsecuredLine({
          ...LINE.settings,
          webhook_error: {
            reason: "secret_mismatch",
            at: "2026-01-01T00:00:00.000Z",
          },
        }),
      ],
    },
  ],
  [
    "keeps an event that is not a message",
    { payload: { event: "presence", instanceId: INSTANCE } },
  ],
  ["treats a bare payload as a ping", { payload: { instanceId: INSTANCE } }],
  [
    "acks a receipt without a message id",
    { payload: { ...ACK, messageId: undefined } },
  ],
  [
    "marks a read receipt on an unread message",
    {
      payload: { ...ACK, ack: 3 },
      routes: [rest("GET", "chat_messages", [{ id: "m-1", read_at: null }])],
    },
  ],
  [
    "leaves a read message as it is",
    {
      payload: { ...ACK, ack: 4 },
      routes: [
        rest("GET", "chat_messages", [
          { id: "m-1", read_at: "2026-01-01T00:00:00Z" },
        ]),
      ],
    },
  ],
  [
    "ignores a delivery receipt",
    {
      payload: { ...ACK, ack: 2 },
      routes: [rest("GET", "chat_messages", [{ id: "m-1", read_at: null }])],
    },
  ],
  [
    "reads a wrapped message event",
    {
      payload: {
        event: "chat",
        instanceId: INSTANCE,
        payload: {
          key: { remoteJid: "972521234567@c.us", id: "K-1", fromMe: false },
          message: { conversation: "היי" },
        },
      },
    },
  ],
  [
    "answers 500 when the message cannot be stored",
    {
      payload: {
        event: "message",
        instanceId: INSTANCE,
        from: "972521234567@c.us",
        body: "היי",
        id: "M-9",
      },
      routes: [
        rest(
          "POST",
          "chat_messages",
          new Status(400, { message: "bad row", code: "22P02" }),
        ),
      ],
    },
  ],
  [
    "drops a webhook it already claimed",
    {
      payload: {
        event: "message",
        instanceId: INSTANCE,
        from: "972521234567@c.us",
        body: "היי",
        id: "M-2",
      },
      routes: [
        rest(
          "POST",
          "processed_webhook_messages",
          new Status(409, { code: "23505", message: "dup" }),
        ),
      ],
    },
  ],
  [
    "continues when the claim fails for another reason",
    {
      payload: {
        event: "message",
        instanceId: INSTANCE,
        from: "972521234567@c.us",
        body: "היי",
        id: "M-3",
      },
      routes: [
        rest(
          "POST",
          "processed_webhook_messages",
          new Status(500, { code: "XX000", message: "down" }),
        ),
        rest("GET", "clients", byUrl([["521234567", [{ id: "client-1" }]]])),
      ],
    },
  ],
];

Deno.test("manus-wa-webhook request and line", async (t) => {
  for (const [name, sent] of SCENARIOS) {
    await t.step(name, async (step) => {
      await assertSnapshot(step, await run(sent));
    });
  }
});

/** The line with other settings, as a route. */
function unsecuredLine(settings: Record<string, unknown>) {
  return rest("GET", "tenant_integrations", [{ ...LINE, settings }]);
}
