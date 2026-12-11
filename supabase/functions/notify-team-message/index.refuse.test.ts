// Characterization of notify-team-message's refusals and empty answers. Each
// response and every request is pinned in a snapshot, so a move-only refactor
// must leave them unchanged.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  body,
  channelGroup,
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
  external,
  rest,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

Deno.test("notify-team-message refusals", async (t) => {
  await t.step("answers a preflight", async () => {
    await assertSnapshot(t, await notify([], { method: "OPTIONS" }));
  });

  await t.step("refuses a request without authorization", async () => {
    await assertSnapshot(t, await notify([], { auth: null }));
  });

  await t.step("refuses a user the token does not resolve", async () => {
    await assertSnapshot(
      t,
      await notify([
        external("/auth/v1/user", new Status(401, { msg: "bad jwt" })),
      ]),
    );
  });

  await t.step("refuses a body without the required fields", async () => {
    await assertSnapshot(
      t,
      await notify([SIGNED_IN], { body: body({ messageContent: "" }) }),
    );
  });

  await t.step("answers 500 on a body that is not JSON", async () => {
    await assertSnapshot(t, await notify([SIGNED_IN], { body: "{" }));
  });

  await t.step(
    "notifies nobody when the channel has no other members",
    async () => {
      await assertSnapshot(
        t,
        await notify([SIGNED_IN, channelGroup(null), members()]),
      );
    },
  );

  await t.step("notifies nobody when every member turned it off", async () => {
    await assertSnapshot(
      t,
      await notify([
        SIGNED_IN,
        channelGroup(null),
        members({ user_id: MEMBER, notify_enabled: false }),
      ]),
    );
  });

  await t.step("notifies nobody without profiles", async () => {
    await assertSnapshot(
      t,
      await notify([
        SIGNED_IN,
        channelGroup(null),
        members({ user_id: MEMBER, notify_enabled: true }),
      ]),
    );
  });

  await t.step(
    "notifies nobody when no member has a phone or group",
    async () => {
      await assertSnapshot(
        t,
        await notify([
          SIGNED_IN,
          channelGroup(null),
          members({ user_id: OTHER, notify_enabled: null }),
          PROFILES,
        ]),
      );
    },
  );

  await t.step("refuses a tenant without a Green API line", async () => {
    await assertSnapshot(
      t,
      await notify([
        SIGNED_IN,
        channelGroup(null),
        members({ user_id: MEMBER, notify_enabled: true }),
        PROFILES,
        senderLine({ api_key: null }),
        tenantLine({ settings: {} }),
      ]),
    );
  });

  await t.step("a members read error notifies nobody", async () => {
    await assertSnapshot(
      t,
      await notify([
        SIGNED_IN,
        rest("GET", "team_channels", new Status(500, { message: "x" })),
        rest("GET", "team_channel_members", new Status(500, { message: "x" })),
      ]),
    );
  });
});
