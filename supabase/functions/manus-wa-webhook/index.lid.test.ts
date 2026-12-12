// Characterization of manus-wa-webhook's private @lid messages: finding the
// real phone (payload, learned map, activation, Green API pairing, Carmen's
// aliases) and the echo guard. Each response and every request is pinned.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import { byUrl, msg, run, type Sent } from "./index.test-fixture.ts";
import {
  Status,
  rest,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const LID = "123456789012345";
const PHONE = "972531112222";

const SCENARIOS: Array<[string, Sent]> = [
  [
    "takes the phone from the payload",
    sent({ senderPn: `${PHONE}@s.whatsapp.net` }),
  ],
  [
    "takes the phone from the learned map",
    sent({}, [rest("GET", "wa_lid_map", [{ phone: PHONE }])]),
  ],
  [
    "reads the real phone the gateway puts in from",
    sent({ from: PHONE, chatId: `${LID}@lid` }),
  ],
  ["reads a sender LID that repeats from", sent({ from: LID, senderLid: LID })],
  [
    "leaves an outbound LID message as it came",
    sent({ fromMe: true, to: `${PHONE}@c.us` }),
  ],
  [
    "drops the echo of our own send",
    sent({}, [chatRows([["typed:", [{ provider: "manus_wa", typed: null }]]])]),
  ],
  [
    "keeps a message typed on a Green API phone",
    sent({}, [
      chatRows([
        [
          "typed:",
          [{ provider: "green_api", typed: "outgoingMessageReceived" }],
        ],
      ]),
    ]),
  ],
  [
    "pairs with the Green API outbound of the same message",
    sent({}, [
      chatRows([
        [
          "sender_phone,raw_provider_data",
          [
            {
              sender_phone: "972549999999",
              raw_provider_data: { idMessage: "OTHER" },
            },
            {
              sender_phone: PHONE,
              raw_provider_data: {
                idMessage: "MSG-1",
                senderData: { sender: "972500000001@c.us" },
              },
              connection_user_id: null,
            },
          ],
        ],
      ]),
    ]),
  ],
  [
    "pairs with the newest Green API outbound when none has the id",
    sent({}, [
      chatRows([
        [
          "sender_phone,raw_provider_data",
          [
            {
              sender_phone: PHONE,
              raw_provider_data: { instanceData: { wid: "972500000009@c.us" } },
            },
          ],
        ],
      ]),
    ]),
  ],
  [
    "completes an activation by its code",
    sent({ body: "הקוד שלי 482913" }, [pending([{}])]),
  ],
  [
    "completes an activation by its quote",
    sent({ body: "קיבלתי", quotedMsgId: "ACT-1" }, [pending([{}])]),
  ],
  [
    "reads pending activations without the group column",
    sent({ body: "482913" }, [
      rest(
        "GET",
        "wa_pending_activations",
        new Status(400, { code: "42703", message: "no column" }),
        (c) => c.url.includes("group_chat_id"),
      ),
      pending([{ group_chat_id: undefined }]),
    ]),
  ],
  [
    "completes an activation by the quoted stanza",
    sent(
      {
        body: "קיבלתי",
        message: { conversation: "קיבלתי", contextInfo: { stanzaId: "ACT-1" } },
      },
      [pending([{}])],
    ),
  ],
  [
    "ignores a group's pending activation",
    sent({ body: "482913" }, [pending([{ group_chat_id: "1203@g.us" }])]),
  ],
  [
    "ignores a code that is part of a longer number",
    sent({ body: "14829135" }, [pending([{}])]),
  ],
  [
    "resolves through Carmen's LID aliases",
    sent(
      { body: "כרמן?" },
      carmenConfig({ carmen_lid_aliases: { [LID]: PHONE } }),
    ),
  ],
  [
    "resolves to the one phone a specific-phone Carmen allows",
    sent(
      {},
      carmenConfig({
        carmen_scope_mode: "specific_phone",
        carmen_allowed_phones: ["+972-53-111-2222"],
      }),
    ),
  ],
  [
    "leaves a LID unresolved when Carmen allows several phones",
    sent({}, carmenConfig({ carmen_allowed_phones: [PHONE, "972549999999"] })),
  ],
  [
    "resolves a short LID through the fallback's allowed phones",
    sent(
      { from: "98765432101@lid" },
      carmenConfig({
        carmen_scope_mode: "specific_phone",
        carmen_allowed_phones: [PHONE, "972549999999"],
      }),
    ),
  ],
  ["keeps an empty LID message unresolved", sent({ body: "" })],
];

Deno.test("manus-wa-webhook private LID message", async (t) => {
  for (const [name, entry] of SCENARIOS) {
    await t.step(name, async (step) => {
      await assertSnapshot(step, await run(entry));
    });
  }
});

/** A private message from an @lid sender. */
function lidMsg(fields: Record<string, unknown>) {
  return msg({ from: `${LID}@lid`, body: "מה נשמע?", ...fields });
}

/** A LID message call with these fields and routes. */
function sent(
  fields: Record<string, unknown>,
  routes: Sent["routes"] = [],
): Sent {
  return {
    payload: lidMsg(fields),
    routes,
  };
}

/** Answers chat_messages reads by a URL fragment. */
function chatRows(answers: Array<[string, unknown]>) {
  return rest("GET", "chat_messages", byUrl(answers));
}

/** Pending activations, from these overrides. */
function pending(rows: Array<Record<string, unknown>>) {
  return rest(
    "GET",
    "wa_pending_activations",
    rows.map((r) => ({
      id: "act-1",
      phone: PHONE,
      code: "482913",
      activation_message_id: "ACT-1",
      group_chat_id: null,
      ...r,
    })),
  );
}

/** A Carmen automation with this trigger configuration. */
function carmenConfig(configuration: Record<string, unknown>) {
  return [
    rest("GET", "automation_flow_steps", [
      { automation_id: "auto-1", configuration },
    ]),
    rest("GET", "automations", [
      { id: "auto-1", name: "כרמן", is_active: true },
    ]),
  ];
}
