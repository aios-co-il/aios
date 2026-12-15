import { assertEquals } from "jsr:@std/assert@1";

import { settleUnaddressedTurn } from "./voice-retry.ts";

Deno.test("settleUnaddressedTurn (aios#1672)", async (t) => {
  const failedVoice = "[הודעת קול · transcription_failed]";

  /** Settles `turn` and returns the result with every reply sent. */
  async function settle(turn: {
    isIncoming: boolean;
    isGroup: boolean;
    messageText: string;
  }) {
    const sent: Array<string> = [];
    const result = await settleUnaddressedTurn(
      { tenantId: "tenant-1", chatId: "972500000001@c.us", ...turn },
      (message) => {
        sent.push(message);
        return Promise.resolve(true);
      },
    );
    return { result, sent };
  }

  await t.step("asks for a resend of a failed private voice note", async () => {
    const { result, sent } = await settle({
      isIncoming: true,
      isGroup: false,
      messageText: failedVoice,
    });

    assertEquals(result, { handled: true, outcome: "active" });
    assertEquals(sent, ["לא הצלחתי לתמלל, אפשר לשלוח שוב?"]);
  });

  await t.step("stays silent in groups and on own outgoing notes", async () => {
    const group = await settle({
      isIncoming: true,
      isGroup: true,
      messageText: failedVoice,
    });
    const outgoing = await settle({
      isIncoming: false,
      isGroup: false,
      messageText: failedVoice,
    });

    for (const { result, sent } of [group, outgoing]) {
      assertEquals(result, { handled: false, reason: "no_keyword" });
      assertEquals(sent, []);
    }
  });

  await t.step("skips text without the keyword as before", async () => {
    const { result, sent } = await settle({
      isIncoming: true,
      isGroup: false,
      messageText: "מה המצב?",
    });

    assertEquals(result, { handled: false, reason: "no_keyword" });
    assertEquals(sent, []);
  });
});
