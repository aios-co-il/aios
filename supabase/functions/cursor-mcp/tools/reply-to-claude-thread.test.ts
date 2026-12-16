import {
  assertEquals,
  assertRejects,
  assertStringIncludes,
} from "jsr:@std/assert@1";

import { replyToClaudeThreadTool } from "./reply-to-claude-thread.ts";
import type { CursorHandoffReplyClient } from "../../_shared/cursor-handoff/deliver-reply.ts";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";
const HANDOFF_ID = "33333333-3333-4333-8333-333333333333";

function makeFakeRpcClient(state: {
  ownerTenantId: string;
  routeActive: boolean;
  answered: boolean;
  queued: Array<{ text: string; session: string }>;
}): CursorHandoffReplyClient {
  return {
    rpc(_fn: string, params: Record<string, unknown>) {
      if (params.p_tenant_id !== state.ownerTenantId) {
        return Promise.resolve({
          data: null,
          error: {
            message: "cursor_handoff_reply: handoff not found for tenant",
          },
        });
      }
      if (!state.routeActive) {
        return Promise.resolve({
          data: null,
          error: {
            message:
              "deliver_route_session_message: route is not an active chat route for this tenant and session",
          },
        });
      }
      if (state.answered) {
        return Promise.resolve({
          data: {
            already_answered: true,
            status: "answered",
            reply_session: "session_abc123",
            queued_message_id: null,
          },
          error: null,
        });
      }
      state.answered = true;
      state.queued.push({
        text: `[Cursor agent TestBot]\n${String(params.p_text)}`,
        session: "session_abc123",
      });
      return Promise.resolve({
        data: {
          already_answered: false,
          status: "answered",
          reply_session: "session_abc123",
          queued_message_id: "msg-1",
        },
        error: null,
      });
    },
  } as unknown as CursorHandoffReplyClient;
}

Deno.test(
  "reply_to_claude_thread: delivers once and is idempotent on repeat",
  async () => {
    const state = {
      ownerTenantId: TENANT_A,
      routeActive: true,
      answered: false,
      queued: [] as Array<{ text: string; session: string }>,
    };
    function client() {
      return makeFakeRpcClient(state);
    }

    const first = await replyToClaudeThreadTool(
      { handoff_id: HANDOFF_ID, text: "PR #2300 is ready." },
      { tenantId: TENANT_A, agentId: null },
      client,
    );
    const second = await replyToClaudeThreadTool(
      { handoff_id: HANDOFF_ID, text: "Duplicate call" },
      { tenantId: TENANT_A, agentId: null },
      client,
    );

    assertStringIncludes(first, "session_abc123");
    assertStringIncludes(second, "idempotent");
    assertEquals(state.queued.length, 1);
    assertStringIncludes(state.queued[0].text, "[Cursor agent TestBot]");
  },
);

Deno.test("reply_to_claude_thread: refuses tenant mismatch", async () => {
  const state = {
    ownerTenantId: TENANT_A,
    routeActive: true,
    answered: false,
    queued: [] as Array<{ text: string; session: string }>,
  };

  await assertRejects(
    () =>
      replyToClaudeThreadTool(
        { handoff_id: HANDOFF_ID, text: "Spoofed" },
        { tenantId: TENANT_B, agentId: null },
        () => makeFakeRpcClient(state),
      ),
    Error,
    "handoff not found for tenant",
  );
  assertEquals(state.queued.length, 0);
});

Deno.test("reply_to_claude_thread: refuses inactive route", async () => {
  const state = {
    ownerTenantId: TENANT_A,
    routeActive: false,
    answered: false,
    queued: [] as Array<{ text: string; session: string }>,
  };

  await assertRejects(
    () =>
      replyToClaudeThreadTool(
        { handoff_id: HANDOFF_ID, text: "To inactive route" },
        { tenantId: TENANT_A, agentId: null },
        () => makeFakeRpcClient(state),
      ),
    Error,
    "not an active chat route",
  );
  assertEquals(state.queued.length, 0);
});
