import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";

import {
  createCursorHandoffSweepHandler,
  type OverdueCursorHandoff,
} from "./handler.ts";
import type { CursorAgentStatus } from "../_shared/cursor-handoff/cursor-status.ts";
import type { DeliverCursorHandoffReplyParams } from "../_shared/cursor-handoff/deliver-reply.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

const TENANT_A = "11111111-1111-4111-8111-111111111111";

Deno.test(
  "cursor-handoff-sweep: rejects unauthorized callers with 401",
  async () => {
    const handle = createCursorHandoffSweepHandler({
      isServiceCaller: () => false,
      getApiKey: () => "key",
      createSupabase: () => ({}) as DbClient,
      getAgentStatus: () => Promise.reject(new Error("should not run")),
      deliverReply: () => Promise.reject(new Error("should not run")),
      now: () => Date.now(),
    });

    const resp = await handle(new Request("https://example.invalid/sweep"));
    assertEquals(resp.status, 401);
  },
);

Deno.test(
  "cursor-handoff-sweep: posts once on FINISHED/ERROR and skips RUNNING or already answered",
  async () => {
    const rows: Array<OverdueCursorHandoff> = [
      {
        id: "h-finished",
        tenant_id: TENANT_A,
        cursor_agent_id: "bc-finished",
        reply_session: "session_abc123",
        pr_url: null,
      },
      {
        id: "h-error",
        tenant_id: TENANT_A,
        cursor_agent_id: "bc-error",
        reply_session: "session_abc123",
        pr_url: null,
      },
      {
        id: "h-running",
        tenant_id: TENANT_A,
        cursor_agent_id: "bc-running",
        reply_session: "session_abc123",
        pr_url: null,
      },
    ];

    const statuses: Record<string, CursorAgentStatus> = {
      "bc-finished": {
        status: "FINISHED",
        runId: "run-1",
        branch: "cursor/pipe",
        prUrl: "https://github.com/aios-co-il/aios/pull/2300",
        summary: "Done",
        url: "https://cursor.com/agents/bc-finished",
      },
      "bc-error": {
        status: "ERROR",
        runId: "run-2",
        branch: null,
        prUrl: null,
        summary: "Tests failed",
        url: "https://cursor.com/agents/bc-error",
      },
      "bc-running": {
        status: "RUNNING",
        runId: "run-3",
        branch: null,
        prUrl: null,
        summary: null,
        url: "https://cursor.com/agents/bc-running",
      },
    };

    const deliveredIds = new Set<string>();
    const postedMessages: Array<DeliverCursorHandoffReplyParams> = [];

    const handle = createCursorHandoffSweepHandler({
      isServiceCaller: () => true,
      getApiKey: () => "crsr_test",
      createSupabase: () => ({}) as DbClient,
      listOverdue: () => Promise.resolve(rows),
      touchChecked: () => Promise.resolve(),
      getAgentStatus: (_key, agentId) => Promise.resolve(statuses[agentId]),
      deliverReply: (_sb, params) => {
        if (deliveredIds.has(params.handoffId)) {
          return Promise.resolve({
            alreadyAnswered: true,
            status: params.targetStatus ?? "finished",
            replySession: "session_abc123",
            queuedMessageId: null,
          });
        }
        deliveredIds.add(params.handoffId);
        postedMessages.push(params);
        return Promise.resolve({
          alreadyAnswered: false,
          status: params.targetStatus ?? "finished",
          replySession: "session_abc123",
          queuedMessageId: `msg-${params.handoffId}`,
        });
      },
      now: () => Date.parse("2026-12-15T12:30:00Z"),
    });

    // First sweep run posts FINISHED (with PR URL) and ERROR once each, skips RUNNING.
    const firstResp = await handle(
      new Request("https://example.invalid/sweep"),
    );
    assertEquals(firstResp.status, 200);
    assertEquals(await firstResp.json(), {
      checked: 3,
      posted: 2,
      skipped: 1,
      failed: 0,
    });
    assertEquals(postedMessages.length, 2);
    assertEquals(postedMessages[0].targetStatus, "finished");
    assertStringIncludes(
      postedMessages[0].text,
      "https://github.com/aios-co-il/aios/pull/2300",
    );
    assertEquals(postedMessages[1].targetStatus, "error");
    assertStringIncludes(postedMessages[1].text, "ERROR");

    // Second sweep run with the same rows posts nothing (idempotent).
    const secondResp = await handle(
      new Request("https://example.invalid/sweep"),
    );
    assertEquals(secondResp.status, 200);
    assertEquals(await secondResp.json(), {
      checked: 3,
      posted: 0,
      skipped: 3,
      failed: 0,
    });
    assertEquals(postedMessages.length, 2);
  },
);
