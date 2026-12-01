import { assertEquals } from "jsr:@std/assert@1";
import { RunState } from "./state.ts";
import { pickRunApproval } from "./pick-run-approval.ts";
import { CORE_TOOLS } from "./core-tools.ts";
import { corsHeaders } from "../runtime.ts";
import { partialApprovalOrigin } from "../executors/approval-origin.test-fixture.ts";
import { approvalConversationKey } from "../approvals/binding.ts";
import { DAVID, ID1 } from "../approvals/test-fixtures.ts";

Deno.test(
  "the run binds and picks the original WhatsApp approval key for partial origins",
  async () => {
    for (const chatId of ["972501234567@c.us", "120363123456789@g.us"]) {
      const fixture = partialApprovalOrigin(chatId);
      const run = new RunState(
        {
          bodyJson: { ...fixture.body, command_text: "כן" },
          surface: "whatsapp",
          request: {},
        },
        {
          supabase: fixture.context.supabase,
          executeTool: async () => ({}),
          tryFastLane: async () => null,
          saveConversationTurn: async () => {},
          corsHeaders,
          CORE_TOOLS,
        },
      );
      run.supabase = fixture.context.supabase;
      run.wa_notify = fixture.body.wa_notify;
      run.serverConversationId = null;
      run.callerPhone = fixture.context.callerPhone ?? null;
      run.command_text = "כן";
      run.devTaskOfferAnswered = false;
      run.isCarmenAgent = true;
      run.pinSkillsOnly = false;
      run.inWorkshopRequest = false;
      run.mayDecideApprovals = true;
      run.resolvedTenantId = "t1";
      run.callerUserId = DAVID;
      run.systemPrompt = "";

      await pickRunApproval(run);

      assertEquals(
        approvalConversationKey(run.approvalConversation),
        fixture.expectedKey,
      );
      assertEquals(run.approvalPick?.kind, "match");
      assertEquals(run.pendingForConfirm?.id, ID1);
    }
  },
);
