import { assert, assertEquals } from "jsr:@std/assert@1";
import { originRun } from "./origin-context.test-fixture.ts";
import { loadRunConversation } from "./load-run-conversation.ts";

Deno.test(
  "partial origins retain the staff-only private WhatsApp fast lane",
  async () => {
    for (const test of [
      { chatId: "972501234567@c.us", expected: 1 },
      { chatId: "120363123456789@g.us", expected: 0 },
    ]) {
      let fastReplies = 0;
      const run = await originRun(test.chatId, "hello", async () => {
        fastReplies++;
        return new Response("fast answer");
      });
      // This stage starts after the verified phone has matched a staff campaigner.
      run.callerCampaignerId = "staff";
      // The stage only starts the fast lane; the setup runs beside it (agent.ts).
      assertEquals(await loadRunConversation(run), undefined);
      assertEquals(fastReplies, test.expected);
      const response = await run.fastLaneReply;
      if (test.expected) {
        assert(response instanceof Response);
        assertEquals(await response.text(), "fast answer");
      } else {
        assertEquals(response, null);
      }
    }
  },
);
