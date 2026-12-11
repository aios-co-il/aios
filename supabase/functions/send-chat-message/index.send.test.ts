// Characterization of send-chat-message's sends: the ManyChat payload for a
// text or a template, the error answer, and the chat history row. Each
// response and every request is pinned in a snapshot.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  CLIENT,
  clientSend,
  contactRow,
  LEAD,
  MANYCHAT_LINE,
  MANYCHAT_OK,
  MEMBER,
  send,
  SIGNED_IN,
  TEMPLATE,
} from "./index.test-fixture.ts";
import {
  external,
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const TEMPLATE_ROW = rest("GET", "manychat_templates", [
  {
    id: TEMPLATE,
    display_name: "תזכורת",
    automation_trigger_name: "reminder",
  },
]);

Deno.test("send-chat-message sends", async (t) => {
  await t.step("sends a client's WhatsApp text and logs it", async () => {
    await assertSnapshot(t, await send(clientSend()));
  });

  await t.step("sends a lead's text on another channel", async () => {
    await assertSnapshot(
      t,
      await send(
        [SIGNED_IN, contactRow("leads"), MEMBER, MANYCHAT_LINE, MANYCHAT_OK],
        { body: { leadId: LEAD, message: "שלום", channel: "instagram" } },
      ),
    );
  });

  await t.step("triggers a template with and without variables", async () => {
    await assertSnapshot(t, {
      variables: await send(clientSend(TEMPLATE_ROW), {
        body: {
          clientId: CLIENT,
          templateId: TEMPLATE,
          templateVariables: { name: "דנה" },
        },
      }),
      none: await send(clientSend(TEMPLATE_ROW), {
        body: {
          leadId: LEAD,
          clientId: CLIENT,
          templateId: TEMPLATE,
          message: "x",
        },
      }),
    });
  });

  await t.step("answers ManyChat's error with a hint", async () => {
    await assertSnapshot(
      t,
      await send(
        clientSend(
          external("api.manychat.com", new Status(400, { message: "bad id" })),
        ),
      ),
    );
  });

  await t.step("still succeeds when the history row fails", async () => {
    await assertSnapshot(
      t,
      await send(
        clientSend(
          rest("POST", "chat_messages", new Status(500, { message: "x" })),
        ),
      ),
    );
  });

  await t.step("answers 500 when ManyChat's reply is not JSON", async () => {
    await assertSnapshot(
      t,
      await send(
        clientSend(external("api.manychat.com", new Response("oops"))),
      ),
    );
  });
});
