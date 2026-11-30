import { assertEquals } from "jsr:@std/assert@1";
import { executeListPendingApprovals } from "./list-pending-approvals.ts";
import { partialApprovalOrigin } from "./approval-origin.test-fixture.ts";
import { ID1 } from "../approvals/test-fixtures.ts";

Deno.test(
  "partial WhatsApp origins list the approval bound to the original chat",
  async () => {
    for (const chatId of ["972501234567@c.us", "120363123456789@g.us"]) {
      const fixture = partialApprovalOrigin(chatId);
      assertEquals(fixture.context.waNotify, null);
      const result = await executeListPendingApprovals({}, fixture.context);
      assertEquals(result.bound_approval_id, ID1);
    }
  },
);

Deno.test(
  "a complete WhatsApp target retains priority over a derived scope",
  async () => {
    const chatId = "972501234567@c.us";
    const fixture = partialApprovalOrigin(chatId, {
      waNotify: {
        surface: "whatsapp",
        tenant_id: "t1",
        automation_id: null,
        connection_user_id: "owner",
        chat_id: chatId,
        phone_number: null,
        is_group: false,
      },
      waChatScope: { chat_id: "972509999999@c.us", is_group: false },
    });
    const result = await executeListPendingApprovals({}, fixture.context);
    assertEquals(result.bound_approval_id, ID1);
  },
);
