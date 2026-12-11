// Characterization of notify-team-message's sends: who is notified, on which
// Green API line, and how group links and phones become chat ids. Each
// response and every request is pinned in a snapshot.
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
  tenantLine,
} from "./index.test-fixture.ts";
import {
  Status,
  rest,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

Deno.test("notify-team-message sends", async (t) => {
  await t.step(
    "sends phones and groups by priority on the sender's line",
    async () => {
      await assertSnapshot(
        t,
        await notify([
          SIGNED_IN,
          channelGroup(null),
          members(
            {
              user_id: MEMBER,
              notify_enabled: true,
              notify_override_phone: "0091-52-111-2222",
            },
            { user_id: OTHER, notify_enabled: true },
            {
              user_id: "77777777-7777-4777-8777-777777777777",
              notify_override_group:
                "https://chat.whatsapp.com/x 120363-99@g.us",
            },
            {
              user_id: "88888888-8888-4888-8888-888888888888",
              notify_override_group: "120363 42",
            },
          ),
          rest("GET", "profiles", [
            {
              id: MEMBER,
              full_name: "רון",
              phone: null,
              notification_group_link: null,
              campaigner_id: null,
            },
            {
              id: OTHER,
              full_name: null,
              phone: null,
              notification_group_link: null,
              campaigner_id: "camp-1",
            },
            {
              id: "77777777-7777-4777-8777-777777777777",
              full_name: "א",
              phone: null,
              notification_group_link: null,
              campaigner_id: null,
            },
            {
              id: "88888888-8888-4888-8888-888888888888",
              full_name: "ב",
              phone: null,
              notification_group_link: null,
              campaigner_id: null,
            },
          ]),
          rest("GET", "campaigners", [{ id: "camp-1", phone: "0521234567" }]),
          senderLine(),
          GREEN_OK,
        ]),
      );
    },
  );

  await t.step(
    "sends the channel group once, on the tenant's line",
    async () => {
      await assertSnapshot(
        t,
        await notify(
          [
            SIGNED_IN,
            channelGroup("120363-55@g.us"),
            members(
              { user_id: MEMBER, notify_enabled: true },
              { user_id: OTHER, notify_enabled: true },
            ),
            PROFILES,
            senderLine({ settings: {} }),
            tenantLine(),
            GREEN_OK,
          ],
          { body: body({ tenantSlug: "", channelName: "", senderName: "" }) },
        ),
      );
    },
  );

  await t.step(
    "profile group, then profile phone; reports failed sends",
    async () => {
      await assertSnapshot(
        t,
        await notify([
          SIGNED_IN,
          channelGroup(null),
          members(
            { user_id: MEMBER, notify_enabled: true },
            { user_id: OTHER, notify_enabled: true },
          ),
          rest("GET", "profiles", [
            {
              id: MEMBER,
              full_name: "רון",
              phone: "+972 50 1234567",
              notification_group_link: "1203-77",
              campaigner_id: null,
            },
            {
              id: OTHER,
              full_name: "גל",
              phone: "0501112222",
              notification_group_link: null,
              campaigner_id: "camp-1",
            },
          ]),
          senderLine(),
          (c) => {
            if (!c.url.includes("api.green-api.com")) {
              return undefined;
            }
            const chatId = JSON.stringify(c.body);
            return chatId.includes("@c.us")
              ? new Status(400, "bad number")
              : new Status(500, "boom");
          },
          GREEN_OK,
        ]),
      );
    },
  );
});
