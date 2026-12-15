// Characterization of green-api-webhook's group messages: each response and
// every request the handler sends is pinned in a snapshot.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  CONTACT_WID,
  GROUP,
  GROUP_JID,
  SELF_WID,
  TEXT,
  bySelect,
  message,
  run,
} from "./index.test-fixture.ts";
import {
  external,
  rest,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const GROUP_NAME = 'לקוח - דנה בע"מ';

Deno.test("green-api-webhook group message", async (t) => {
  await t.step(
    "stores a phone-sent message and finds the invite link",
    async () => {
      await assertSnapshot(
        t,
        await run(
          message(
            "outgoingMessageReceived",
            GROUP_JID,
            {
              typeMessage: "contactMessage",
              contactMessageData: {
                displayName: "Yossi",
                vcard: "BEGIN:VCARD\nTEL;type=CELL:+972 52 765 4321\nEND:VCARD",
              },
            },
            SELF_WID,
          ),
          [
            rest(
              "GET",
              "whatsapp_groups",
              bySelect(
                [
                  ["whatsapp_avatar_url", [{ whatsapp_avatar_url: null }]],
                  [
                    "invite_link",
                    [
                      {
                        group_name: GROUP_NAME,
                        group_chat_id: GROUP_JID,
                        invite_link: null,
                      },
                    ],
                  ],
                ],
                [{ id: GROUP, is_blocked: false, group_name: GROUP_NAME }],
              ),
            ),
            external("/getAvatar/", {
              urlAvatar: "https://pps.whatsapp.net/g.jpg",
            }),
            external("/getGroupData/", {
              subject: GROUP_NAME,
              groupInviteLink: null,
            }),
            external("/getGroupInviteLink/", {
              inviteLink: "https://chat.whatsapp.com/G1",
            }),
            rest("POST", "chat_messages", [{ id: "msg-4" }]),
          ],
        ),
      );
    },
  );

  await t.step(
    "renames a placeholder group on an incoming message",
    async () => {
      await assertSnapshot(
        t,
        await run(
          message("incomingMessageReceived", GROUP_JID, {
            typeMessage: "locationMessage",
            locationMessageData: { nameLocation: "המשרד" },
          }),
          [
            rest(
              "GET",
              "whatsapp_groups",
              bySelect(
                [
                  [
                    "whatsapp_avatar_url",
                    [{ whatsapp_avatar_url: "https://pps.whatsapp.net/g.jpg" }],
                  ],
                  [
                    "invite_link",
                    [
                      {
                        group_name: "צוות",
                        group_chat_id: GROUP_JID,
                        invite_link: "https://chat.whatsapp.com/OLD",
                      },
                    ],
                  ],
                ],
                [{ id: GROUP, is_blocked: false, group_name: "קבוצה 3532" }],
              ),
            ),
            external("/getGroupData/", {
              subject: "צוות",
              groupInviteLink: "https://chat.whatsapp.com/NEW",
            }),
            rest("GET", "chat_tags", [{ id: "tag-unread" }]),
            rest("POST", "chat_messages", [{ id: "msg-5" }]),
          ],
        ),
      );
    },
  );

  await t.step("creates an unknown group from its Green API data", async () => {
    await assertSnapshot(
      t,
      await run(
        message(
          "incomingMessageReceived",
          GROUP_JID,
          { typeMessage: "stickerMessage" },
          CONTACT_WID,
        ),
        [
          rest("POST", "whatsapp_groups", [{ id: GROUP }]),
          external("/getGroupData/", {
            subject: "קבוצה חדשה ממש",
            groupInviteLink: "https://chat.whatsapp.com/FRESH",
          }),
          rest("POST", "chat_messages", [{ id: "msg-8" }]),
        ],
      ),
    );
  });

  await t.step("skips a blocked group", async () => {
    await assertSnapshot(
      t,
      await run(message("incomingMessageReceived", GROUP_JID, TEXT), [
        rest("GET", "whatsapp_groups", [
          { id: GROUP, is_blocked: true, group_name: "חסומה לגמרי כאן" },
        ]),
      ]),
    );
  });
});
