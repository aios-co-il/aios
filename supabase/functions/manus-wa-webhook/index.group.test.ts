// Characterization of manus-wa-webhook's group messages: the owning tenant,
// the author, the echo and repeat guards, the stored row, activations and
// the hand-off to projects and Carmen. Each response and request is pinned.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  MY_PHONE,
  OTHER_TENANT,
  TENANT,
  byUrl,
  projectRoute,
  msg,
  run,
  type Sent,
} from "./index.test-fixture.ts";
import {
  Status,
  rest,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const GROUP = "120363000000000001@g.us";
const AUTHOR = "972521234567@c.us";
const AUTHOR_LID = "123456789012345@lid";

const SCENARIOS: Array<[string, Sent]> = [
  [
    "stores a member's message in its registered group",
    sent({ senderName: "Dana" }, [registered(TENANT)]),
  ],
  ["registers a group it has not seen", sent({ groupName: "לקוח - דנה" })],
  [
    "routes a group registered to another tenant there",
    sent({}, [registered(OTHER_TENANT)]),
  ],
  [
    "keeps the group when its own Carmen runs open-member groups",
    sent({}, [
      registered(OTHER_TENANT),
      rest(
        "GET",
        "automation_flow_steps",
        byUrl([
          [
            "select=configuration&",
            [{ configuration: { carmen_open_member_groups: true } }],
          ],
        ]),
      ),
    ]),
  ],
  [
    "finds the group in the to field",
    sent({ from: AUTHOR, to: GROUP, author: undefined, participant: AUTHOR }),
  ],
  [
    "finds the group in the group id",
    sent({
      from: "972521234567",
      chatId: undefined,
      groupId: GROUP,
      author: AUTHOR,
    }),
  ],
  [
    "takes the author's phone for its LID from the payload",
    sent({ author: AUTHOR_LID, senderPn: "972531112222@s.whatsapp.net" }),
  ],
  [
    "takes the author's phone for its LID from the learned map",
    sent({ author: AUTHOR_LID }, [
      rest("GET", "wa_lid_map", [{ phone: "972531112222" }]),
    ]),
  ],
  [
    "takes an unnamed author from the paired Green API event",
    sent({ author: undefined }, [
      registered(TENANT),
      rest(
        "GET",
        "chat_messages",
        byUrl([
          [
            "idMessage=eq.MSG-1",
            [
              {
                sender_phone: null,
                raw_provider_data: {
                  senderData: { sender: "972531112222@c.us" },
                },
              },
            ],
          ],
        ]),
      ),
    ]),
  ],
  [
    "falls back to the paired event's text and learns the LID",
    sent({ author: AUTHOR_LID }, [
      rest(
        "GET",
        "chat_messages",
        byUrl([
          [
            "message_text=eq.",
            [
              { sender_phone: "120363000000000001", raw_provider_data: {} },
              { sender_phone: "972531112222", raw_provider_data: {} },
            ],
          ],
        ]),
      ),
    ]),
  ],
  [
    "drops the mirror of the line's own message",
    sent({ author: `${MY_PHONE}@c.us` }),
  ],
  [
    "drops the mirror of the line's number with a prefix",
    sent({ author: `00${MY_PHONE}@c.us` }),
  ],
  [
    "drops the mirror of the line's number without its country code",
    sent({ author: "500000001@c.us" }),
  ],
  ["drops an outgoing group message", sent({ fromMe: true })],
  [
    "prefers a phone participant over a LID author",
    sent({ author: AUTHOR_LID, participant: AUTHOR }, [registered(TENANT)]),
  ],
  [
    "prefers a phone participant over another author",
    sent({ author: "972549999999@s.whatsapp.net", participant: AUTHOR }, [
      registered(TENANT),
    ]),
  ],
  [
    "ignores a payload phone that is the LID itself",
    sent({ author: AUTHOR_LID, senderPn: "123456789012345" }),
  ],
  [
    "skips a paired event whose sender is the group itself",
    sent({ from: "972541112233@g.us", author: undefined }, [
      registered(TENANT),
      rest(
        "GET",
        "chat_messages",
        byUrl([
          [
            "idMessage=eq.MSG-1",
            [
              { sender_phone: "972541112233", raw_provider_data: {} },
              { sender_phone: "972531112222", raw_provider_data: {} },
            ],
          ],
        ]),
      ),
    ]),
  ],
  [
    "drops the echo of our own send to the group",
    sent({}, [
      registered(TENANT),
      rest(
        "GET",
        "chat_messages",
        byUrl([["typed:", [{ provider: "manus_wa", typed: null }]]]),
      ),
    ]),
  ],
  [
    "drops a repeated Carmen turn",
    sent({ body: "כרמן מה המצב?" }, [
      rest(
        "POST",
        "processed_webhook_messages",
        new Status(409, { code: "23505", message: "dup" }),
        (c) => JSON.stringify(c.body).includes("carmen_group_turn"),
      ),
    ]),
  ],
  [
    "lets a first Carmen turn through",
    sent({ body: "כרמן מה המצב?" }, [registered(TENANT)]),
  ],
  [
    "binds a member by an activation code and confirms",
    sent({ author: AUTHOR_LID, body: "הקוד 482913" }, [
      registered(TENANT),
      rest("GET", "wa_pending_activations", [
        {
          id: "act-1",
          phone: "972531112222",
          code: "482913",
          group_chat_id: GROUP,
        },
      ]),
    ]),
  ],
  [
    "sends a bound group's message to its project",
    sent({}, [registered(TENANT), projectRoute([])]),
  ],
  [
    "keeps going when the group row cannot be saved",
    sent({}, [
      rest("POST", "whatsapp_groups", new Status(400, { message: "bad" })),
    ]),
  ],
  [
    "keeps going when the message row cannot be saved",
    sent({}, [
      registered(TENANT),
      rest("POST", "chat_messages", new Status(400, { message: "bad" })),
    ]),
  ],
  [
    "skips storing an empty group message",
    sent({ body: "" }, [registered(TENANT)]),
  ],
];

Deno.test("manus-wa-webhook group message", async (t) => {
  for (const [name, entry] of SCENARIOS) {
    await t.step(name, async (step) => {
      await assertSnapshot(step, await run(entry));
    });
  }
});

/** A member's text message in the group. */
function groupMsg(fields: Record<string, unknown>) {
  return msg({
    from: GROUP,
    author: AUTHOR,
    body: "מישהו ראה את הדוח?",
    ...fields,
  });
}

/** A group message call with these fields and routes. */
function sent(
  fields: Record<string, unknown>,
  routes: Sent["routes"] = [],
): Sent {
  return {
    payload: groupMsg(fields),
    routes,
  };
}

/** Answers whatsapp_groups reads by a URL fragment. */
function groups(answers: Array<[string, unknown]>) {
  return rest("GET", "whatsapp_groups", byUrl(answers));
}

/** The group, registered to this tenant. */
function registered(tenantId: string) {
  return groups([
    ["select=tenant_id", [{ tenant_id: tenantId }]],
    ["select=id,is_blocked", [{ id: "wg-1", is_blocked: false }]],
    [`tenant_id=eq.${tenantId}`, [{ id: "wg-1" }]],
  ]);
}
