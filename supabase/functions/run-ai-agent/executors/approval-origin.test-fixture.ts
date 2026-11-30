import { executorClient } from "./executor-client.test-fixture.ts";
import { runAgentRequestSchema } from "../request/body.ts";
import { approvalConversationKey } from "../approvals/binding.ts";
import { row, ID1, DAVID } from "../approvals/test-fixtures.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

/** A legacy partial origin and an existing approval bound to its original chat key. */
export function partialApprovalOrigin(
  chatId: string,
  overrides: Partial<ToolExecutionContext> = {},
) {
  const body = runAgentRequestSchema.parse({ wa_notify: { chat_id: chatId } });
  const expectedKey = approvalConversationKey({ waChatId: chatId });
  const pending = row(ID1, {
    created_at: new Date().toISOString(),
    expires_at: null,
    context: { conversation_key: expectedKey },
  });
  const fixture = executorClient(
    [],
    200,
    {
      actorUserId: DAVID,
      surface: "whatsapp",
      callerPhone: "+972 50-123-4567",
      waNotify: body.wa_notify,
      waChatScope: body.wa_chat_scope,
      ...overrides,
    },
    undefined,
    (url) => {
      if (url.pathname.endsWith("/agent_approval_queue")) {
        return [pending];
      }
      if (url.pathname.endsWith("/user_roles")) {
        return [{ role: "owner", tenant_id: "t1" }];
      }
      if (url.pathname.endsWith("/tenant_users")) {
        return [{ id: "membership" }];
      }
      throw new Error("Unexpected approval picker request");
    },
  );
  return { ...fixture, body, expectedKey };
}
