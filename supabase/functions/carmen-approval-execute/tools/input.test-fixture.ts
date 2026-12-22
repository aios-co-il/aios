import { FakeTime } from "jsr:@std/testing@1/time";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Json } from "../../_shared/database.types.ts";
import { fakeSupabaseHttp } from "../../_shared/testing/fake-supabase-http.ts";
import { withRuntime } from "../../_shared/testing/served-handler.ts";
import type { ApprovalRun } from "../run.ts";

/** Run an already claimed approval through its real tool with Supabase HTTP recorded. */
export async function withApproval<T>(
  toolInput: Json,
  execute: (
    run: ApprovalRun,
    db: ReturnType<typeof fakeSupabaseHttp>,
  ) => Promise<T>,
  at = new Date(),
): Promise<T> {
  using time = new FakeTime(at);
  void time;

  const db = fakeSupabaseHttp({
    supabaseUrl: "https://approval.test",
    tables: {
      ai_agents: [
        { id: "agent-1", tenant_id: "tenant-1", name: "Carmen", active: true },
      ],
      automations: [
        {
          id: "automation-1",
          tenant_id: "tenant-1",
          name: "Flow",
          active: true,
          trigger_type: "manual_command",
        },
      ],
      clients: [{ id: "client-1", name: "Client" }],
    },
  });

  return await withRuntime({ env: {}, fetch: db.fetch }, async () => {
    const run: ApprovalRun = {
      supabase: createClient("https://approval.test", "test-service-key"),
      approvalId: "approval-1",
      approvedBy: "owner-1",
      row: {
        id: "approval-1",
        tenant_id: "tenant-1",
        status: "executing",
        action_type: "tool_call",
        agent_id: null,
        approved_at: null,
        approved_by: null,
        context: null,
        created_at: "2026-12-17T00:00:00Z",
        description: null,
        executed_at: null,
        execution_result: null,
        expires_at: null,
        proposed_changes: null,
        requested_by: "user-1",
        run_id: null,
        title: "Approved operation",
        tool_input: toolInput,
        tool_name: null,
      },
    };

    return await execute(run, db);
  });
}
