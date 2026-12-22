// aios#2528: a Green API call that never answers must not keep the message from
// being stored. On the old code these handler calls never return.
import { assertEquals } from "jsr:@std/assert@1";

import {
  external,
  rest,
  Stalled,
  type Route,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import {
  CONTACT_WID,
  GROUP,
  GROUP_JID,
  SELF_WID,
  TEXT,
  message,
  run,
  type Run,
} from "./index.test-fixture.ts";

Deno.test("green-api-webhook with a stalled Green API", async (t) => {
  await t.step("stores an unknown number's message, no avatar", async () => {
    const result = await runWithShortTimeouts(
      message("outgoingMessageReceived", CONTACT_WID, TEXT, SELF_WID),
      [
        external("/getAvatar/", new Stalled()),
        rest("POST", "chat_messages", [{ id: "msg-1" }]),
      ],
    );

    assertStored(result, "/getAvatar/");
  });

  await t.step("stores a known group's message", async () => {
    const result = await runWithShortTimeouts(
      message("incomingMessageReceived", GROUP_JID, TEXT),
      [
        rest("GET", "whatsapp_groups", [
          { id: GROUP, is_blocked: false, group_name: "קבוצה 3532" },
        ]),
        external("api.green-api.com", new Stalled()),
        rest("POST", "chat_messages", [{ id: "msg-2" }]),
      ],
    );

    assertStored(result, "/getGroupData/");
  });

  await t.step("creates a new group under a placeholder name", async () => {
    const result = await runWithShortTimeouts(
      message("incomingMessageReceived", GROUP_JID, TEXT),
      [
        rest("POST", "whatsapp_groups", [{ id: GROUP }]),
        external("api.green-api.com", new Stalled()),
        rest("POST", "chat_messages", [{ id: "msg-3" }]),
      ],
    );

    assertStored(result, "/getGroupData/");
  });

  await t.step("stores a voice note whose audio download stalls", async () => {
    const result = await runWithShortTimeouts(
      message("incomingMessageReceived", CONTACT_WID, {
        typeMessage: "audioMessage",
        fileMessageData: { downloadUrl: "https://files.green-api.com/v.ogg" },
      }),
      [
        external("/v.ogg", new Stalled()),
        external("/getAvatar/", { urlAvatar: null }),
        rest("POST", "chat_messages", [{ id: "msg-4" }]),
      ],
    );

    assertStored(result, "/v.ogg");
  });
});

/** Runs the webhook with every AbortSignal.timeout cut to a few ms. */
async function runWithShortTimeouts(
  payload: unknown,
  routes: Array<Route>,
): Promise<Run> {
  const original = AbortSignal.timeout;
  AbortSignal.timeout = () => original.call(AbortSignal, 10);

  try {
    return await run(payload, routes);
  } finally {
    AbortSignal.timeout = original;
  }
}

/** The stalled call was made, and the message was still stored and claimed. */
function assertStored({ status, calls }: Run, stalledPart: string): void {
  const paths = calls.map(
    (call) => `${call.method} ${new URL(call.url).pathname}`,
  );

  assertEquals(status, 200);
  assertEquals(
    calls.some((call) => call.url.includes(stalledPart)),
    true,
  );
  assertEquals(
    paths.filter((path) => path === "POST /rest/v1/chat_messages").length,
    1,
  );
  assertEquals(
    paths.includes("PATCH /rest/v1/processed_webhook_messages"),
    true,
  );
}
