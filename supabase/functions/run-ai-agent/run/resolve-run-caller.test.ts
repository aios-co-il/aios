import { assertEquals } from "jsr:@std/assert@1";
import { originRun } from "./origin-context.test-fixture.ts";
import { confirmFindingDraft } from "../finding-draft/confirm.ts";

Deno.test(
  "a partial group origin retains the private-chat-only finding confirmation guard",
  async () => {
    const run = await originRun("120363123456789@g.us", "תעדי 57");
    let reads = 0;
    let writes = 0;
    const result = await confirmFindingDraft(
      {
        findLive: async () => {
          reads++;
          return null;
        },
        confirm: async () => {
          writes++;
          return { outcome: "not_found" };
        },
      },
      {
        tenantId: "t1",
        args: { short_code: 57 },
        requesterUserId: run.humanRequesterUserId,
        reply: run.findingDraftReply,
      },
    );
    assertEquals(result.error, "private_chat_only");
    assertEquals([reads, writes], [0, 0]);
  },
);
