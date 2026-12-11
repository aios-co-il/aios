// Characterization of notify-team-message's one-target sends (targetOverride):
// which group or phone it picks. Each response and every request is pinned.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  body,
  channelGroup,
  GREEN_OK,
  MEMBER,
  members,
  notify,
  OTHER,
  PROFILES,
  senderLine,
  SIGNED_IN,
} from "./index.test-fixture.ts";
import {
  Status,
  external,
  rest,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

Deno.test("notify-team-message one target", async (t) => {
  await t.step(
    "a group override target resolves channel, member, profile",
    async () => {
      await assertSnapshot(t, {
        channel: await notify(
          [
            SIGNED_IN,
            channelGroup("https://x 1203-1@g.us"),
            members({ user_id: MEMBER }),
            PROFILES,
            senderLine(),
            GREEN_OK,
          ],
          { body: body({ targetOverride: { type: "group" } }) },
        ),
        member: await notify(
          [
            SIGNED_IN,
            channelGroup(null),
            members(
              { user_id: MEMBER },
              { user_id: OTHER, notify_override_group: "abc 1203-2" },
            ),
            PROFILES,
            senderLine(),
            GREEN_OK,
          ],
          { body: body({ targetOverride: { type: "group" } }) },
        ),
        profile: await notify(
          [
            SIGNED_IN,
            channelGroup(null),
            members({ user_id: MEMBER }),
            rest("GET", "profiles", [
              {
                id: MEMBER,
                full_name: "רון",
                phone: "050",
                notification_group_link: "1203-3@g.us",
                campaigner_id: null,
              },
            ]),
            senderLine(),
            GREEN_OK,
          ],
          { body: body({ targetOverride: { type: "group" } }) },
        ),
        none: await notify(
          [
            SIGNED_IN,
            channelGroup(null),
            members({ user_id: MEMBER }),
            PROFILES,
            senderLine(),
            GREEN_OK,
          ],
          { body: body({ targetOverride: { type: "group" } }) },
        ),
      });
    },
  );

  await t.step("a contact override target sends one phone", async () => {
    await assertSnapshot(t, {
      phone: await notify(
        [
          SIGNED_IN,
          channelGroup(null),
          members({ user_id: MEMBER }),
          PROFILES,
          senderLine(),
          GREEN_OK,
        ],
        {
          body: body({
            targetOverride: {
              type: "contact",
              phone: "00 972-50-999-8888",
              name: "יוסי",
            },
          }),
        },
      ),
      local: await notify(
        [
          SIGNED_IN,
          channelGroup(null),
          members({ user_id: MEMBER }),
          PROFILES,
          senderLine(),
          external("api.green-api.com", new Status(502, "down")),
        ],
        {
          body: body({
            targetOverride: { type: "contact", phone: "0509998888" },
          }),
        },
      ),
      noPhone: await notify(
        [
          SIGNED_IN,
          channelGroup(null),
          members({ user_id: MEMBER }),
          PROFILES,
          senderLine(),
          GREEN_OK,
        ],
        { body: body({ targetOverride: { type: "contact" } }) },
      ),
      thrown: await notify(
        [
          SIGNED_IN,
          channelGroup("1203-9@g.us"),
          members({ user_id: MEMBER }),
          PROFILES,
          senderLine(),
          () => {
            throw new TypeError("network down");
          },
        ],
        { body: body({ targetOverride: { type: "group" } }) },
      ),
    });
  });
});
