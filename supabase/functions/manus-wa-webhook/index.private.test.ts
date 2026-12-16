// Characterization of manus-wa-webhook's private messages: the contact
// lookup, the stored row, the outbound guard, voice notes and the hand-off
// to projects and Carmen. Each response and every request is pinned.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  MY_PHONE,
  byUrl,
  projectRoute,
  msg,
  run,
  type Sent,
} from "./index.test-fixture.ts";
import { rest } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const DANA = "972521234567@c.us";

const SCENARIOS: Array<[string, Sent]> = [
  [
    "stores a client's message and hands it to Carmen",
    {
      payload: msg({
        from: DANA,
        body: "שלום, מה עם הדוח?",
        senderName: "Dana",
      }),
      routes: [rest("GET", "clients", [{ id: "client-1" }])],
    },
  ],
  [
    "stores a lead's message",
    {
      payload: msg({ from: DANA, body: "אפשר פרטים?" }),
      routes: [rest("GET", "leads", [{ id: "lead-1" }])],
    },
  ],
  [
    "drops a message it already stored",
    {
      payload: msg({ from: DANA, body: "שוב" }),
      routes: [
        rest(
          "GET",
          "chat_messages",
          byUrl([["raw_provider_data->>id", [{ id: "m-1" }]]]),
        ),
      ],
    },
  ],
  [
    "skips an outbound message to a third party",
    {
      payload: msg({
        from: `${MY_PHONE}@c.us`,
        to: DANA,
        body: "נדבר מחר",
        fromMe: true,
      }),
    },
  ],
  [
    "lets an outbound message with the trigger word reach Carmen",
    {
      payload: msg({
        from: `${MY_PHONE}@c.us`,
        to: DANA,
        body: "כרמן תסכמי לי",
        direction: "outgoing",
      }),
    },
  ],
  [
    "lets an outbound message into an open Carmen session",
    {
      payload: msg({
        from: `${MY_PHONE}@c.us`,
        to: DANA,
        body: "ומה עוד?",
        fromMe: "true",
      }),
      routes: [
        rest(
          "GET",
          "carmen_whatsapp_sessions",
          byUrl([["select=id&", [{ id: "s-1" }]]]),
        ),
      ],
    },
  ],
  [
    "reads the line's own number as outbound",
    { payload: msg({ from: `${MY_PHONE}@c.us`, to: DANA, body: "קרמן?" }) },
  ],
  [
    "sends a project word to its project",
    {
      payload: msg({ from: DANA, body: "קלוד תבדוק את זה" }),
      routes: [projectRoute(["972521234567"])],
    },
  ],
  [
    "takes a wrapped key message with a quoted id",
    {
      payload: {
        event: "message",
        instanceId: "inst-1",
        data: {
          key: { remoteJid: DANA, id: "K-2", fromMe: false },
          message: { conversation: "כן", contextInfo: { stanzaId: "Q-1" } },
          pushName: "Dana",
        },
      },
    },
  ],
  [
    "keeps a body that carries a voice transcript",
    { payload: msg({ from: DANA, body: "🎤 תזכירי לי מחר" }) },
  ],
  [
    "marks a body sent with audio as voice",
    {
      payload: msg({
        from: DANA,
        body: "תזכירי לי מחר",
        hasMedia: true,
        type: "ptt",
        media: { url: "https://media.test/a.ogg", mimetype: "audio/ogg" },
      }),
    },
  ],
  [
    "takes a voice transcript from the paired Green API row",
    {
      payload: msg({
        from: DANA,
        body: "",
        hasMedia: true,
        message: { audioMessage: { mimetype: "audio/ogg; codecs=opus" } },
      }),
      routes: [
        rest(
          "GET",
          "chat_messages",
          byUrl([["idMessage", [{ message_text: "🎤 נדבר בערב" }]]]),
        ),
      ],
    },
  ],
  [
    "keeps the paired Green API voice failure",
    {
      payload: msg({
        from: DANA,
        hasMedia: true,
        message: { audioMessage: { mimetype: "audio/ogg" } },
      }),
      routes: [
        rest(
          "GET",
          "chat_messages",
          byUrl([
            [
              "idMessage",
              [{ message_text: "[הודעת קול · transcription_failed]" }],
            ],
          ]),
        ),
      ],
    },
  ],
  [
    "reads the text of a wrapped data event",
    {
      payload: {
        event: "message",
        instanceId: "inst-1",
        data: { from: DANA, text: "שלום", id: "D-1" },
      },
    },
  ],
  [
    "logs a voice note it cannot read",
    {
      payload: msg({
        from: DANA,
        hasMedia: true,
        mimeType: "audio/ogg",
        audio: { url: "https://media.test/b.ogg" },
      }),
    },
  ],
  [
    "stores media that is not audio",
    {
      payload: msg({
        from: DANA,
        hasMedia: true,
        message: { imageMessage: { mimetype: "image/jpeg" } },
      }),
    },
  ],
  ["stores an empty message", { payload: msg({ from: DANA, body: "" }) }],
  [
    "passes a Carmen automation the turn",
    {
      payload: msg({ from: DANA, body: "כרמן מה המצב?" }),
      routes: [
        carmenStep({ carmen_scope_mode: "all" }),
        rest("GET", "automations", [
          { id: "auto-1", name: "כרמן", is_active: true },
        ]),
      ],
    },
  ],
  [
    "tells Carmen a transcribed body is a voice note",
    {
      payload: msg({ from: DANA, body: "🎤 כרמן מה המצב?" }),
      routes: [
        carmenStep({ carmen_scope_mode: "all" }),
        rest("GET", "automations", [
          { id: "auto-1", name: "כרמן", is_active: true },
        ]),
      ],
    },
  ],
];

Deno.test("manus-wa-webhook private message", async (t) => {
  for (const [name, sent] of SCENARIOS) {
    await t.step(name, async (step) => {
      await assertSnapshot(step, await run(sent));
    });
  }
});

/** A Carmen trigger step with this configuration. */
function carmenStep(configuration: Record<string, unknown>) {
  return rest("GET", "automation_flow_steps", [
    { automation_id: "auto-1", configuration },
  ]);
}
