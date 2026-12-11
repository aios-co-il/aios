// Characterization of green-api-webhook's private-chat messages: each
// response and every request the handler sends is pinned in a snapshot.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  CLIENT,
  CONTACT_WID,
  LEAD,
  SELF_WID,
  TEXT,
  bySelect,
  message,
  run,
} from "./index.test-fixture.ts";
import {
  external,
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

Deno.test("green-api-webhook private message", async (t) => {
  await t.step("drops a redelivered message", async () => {
    await assertSnapshot(
      t,
      await run(message("incomingMessageReceived", CONTACT_WID, TEXT), [
        rest(
          "POST",
          "processed_webhook_messages",
          new Status(409, { code: "23505", message: "duplicate key" }),
        ),
      ]),
    );
  });

  await t.step("stores a client's text and dispatches it", async () => {
    await assertSnapshot(
      t,
      await run(message("incomingMessageReceived", CONTACT_WID, TEXT), [
        rest(
          "GET",
          "clients",
          bySelect(
            [
              ["select=name", [{ name: "Client Ltd" }]],
              ["whatsapp_avatar_url", [{ whatsapp_avatar_url: null }]],
            ],
            [{ id: CLIENT }],
          ),
        ),
        external("/getAvatar/", {
          urlAvatar: "https://pps.whatsapp.net/a.jpg",
        }),
        rest("GET", "chat_tags", [{ id: "tag-unread" }]),
        rest("GET", "chat_contact_tags", [{ tag_id: "tag-unread" }]),
        rest("POST", "chat_messages", [{ id: "msg-1" }]),
      ]),
    );
  });

  await t.step(
    "stores an unknown number's document and mirrors it",
    async () => {
      await assertSnapshot(
        t,
        await run(
          message("incomingMessageReceived", CONTACT_WID, {
            typeMessage: "documentMessage",
            fileMessageData: {
              fileName: "quote.pdf",
              downloadUrl: "https://files.green-api.com/quote.pdf",
            },
          }),
          [
            external("/getAvatar/", { urlAvatar: null }),
            rest("GET", "team_channel_whatsapp_links", [
              {
                channel_id: "chan-1",
                forward_files: true,
                display_name: "Ops",
              },
            ]),
            rest("POST", "chat_messages", [{ id: "msg-2" }]),
          ],
        ),
      );
    },
  );

  await t.step("stores a lead's voice note whose audio is gone", async () => {
    await assertSnapshot(
      t,
      await run(
        message("incomingMessageReceived", CONTACT_WID, {
          typeMessage: "audioMessage",
          fileMessageData: { downloadUrl: "https://files.green-api.com/v.ogg" },
        }),
        [
          external("/v.ogg", new Status(404, {})),
          rest(
            "GET",
            "leads",
            bySelect(
              [
                ["contact_name", [{ contact_name: "Lead Name" }]],
                [
                  "whatsapp_avatar_url",
                  [{ whatsapp_avatar_url: "https://pps.whatsapp.net/l.jpg" }],
                ],
              ],
              [{ id: LEAD }],
            ),
          ),
          rest("POST", "chat_messages", [{ id: "msg-3" }]),
        ],
      ),
    );
  });

  await t.step("stores a message typed on the phone to a lead", async () => {
    await assertSnapshot(
      t,
      await run(
        message(
          "outgoingMessageReceived",
          CONTACT_WID,
          {
            typeMessage: "reactionMessage",
            reactionMessage: { reaction: "❤️" },
          },
          SELF_WID,
        ),
        [
          rest("GET", "leads", [{ id: LEAD, whatsapp_avatar_url: "x" }]),
          rest("POST", "chat_messages", [{ id: "msg-7" }]),
        ],
      ),
    );
  });

  await t.step(
    "hands a merged API echo to its stored send's mirror",
    async () => {
      await assertSnapshot(
        t,
        await run(
          message("outgoingAPIMessageReceived", CONTACT_WID, TEXT, SELF_WID),
          [
            rest("GET", "clients", [{ id: CLIENT, whatsapp_avatar_url: "x" }]),
            rest("POST", "chat_messages", []),
          ],
        ),
      );
    },
  );

  await t.step("hands a stored API echo to its pending mirror", async () => {
    await assertSnapshot(
      t,
      await run(
        message("outgoingAPIMessageReceived", CONTACT_WID, TEXT, SELF_WID),
        [
          rest("GET", "chat_messages", [
            { id: "msg-6", team_forward: "pending" },
          ]),
        ],
      ),
    );
  });

  await t.step("skips a blocked number", async () => {
    await assertSnapshot(
      t,
      await run(message("incomingMessageReceived", CONTACT_WID, TEXT), [
        rest("GET", "blocked_contacts", [{ id: "blocked-2" }]),
      ]),
    );
  });

  await t.step("releases the claim when storing fails", async () => {
    await assertSnapshot(
      t,
      await run(message("incomingMessageReceived", CONTACT_WID, TEXT), [
        rest(
          "POST",
          "chat_messages",
          new Status(500, { message: "insert failed" }),
        ),
      ]),
    );
  });
});
