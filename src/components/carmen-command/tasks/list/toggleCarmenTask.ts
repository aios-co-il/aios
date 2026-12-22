import { supabase } from "@/integrations/supabase/client";
import type { CarmenTaskRow } from "@/lib/carmenTaskRows";
import { requireTenantId } from "@/lib/requireTenantId";
import { computeNextRun } from "../../../../../supabase/functions/_shared/agent-task-schedule.ts";
import { toggleAutomation } from "../automationSwitch";
import { agentTaskWriteError } from "./agentTaskWriteError";

import type { TablesUpdate } from "@/integrations/supabase/types";

/** Flip the row's on/off in its own table; returns the new state. */
export async function toggleCarmenTask(
  row: CarmenTaskRow,
  tenantId: string | null,
) {
  const on = !row.enabled;
  if (row.source === "agent_tasks") {
    await toggleAgentTask(row, on);
  } else if (row.source === "goals") {
    await throwIfError(
      supabase
        .from("goals")
        .update(
          on
            ? { status: "active", next_run_at: new Date().toISOString() }
            : { status: "paused" },
        )
        .eq("id", row.id),
    );
  } else if (row.source === "automation") {
    await toggleAutomation(requireTenantId(tenantId), row.id, on);
  } else if (row.source === "cron_job") {
    await throwIfError(
      supabase.rpc("update_system_cron_job", {
        p_jobid: Number(row.id),
        p_active: on,
      }),
    );
  }
  return on;
}

/** Enable or pause an agent task; a resumed paused task goes back to pending. */
async function toggleAgentTask(
  row: Extract<CarmenTaskRow, { source: "agent_tasks" }>,
  on: boolean,
) {
  const raw = row.raw;
  const patch: TablesUpdate<"agent_tasks"> = { enabled: on };
  // Resuming a cron task schedules from now — missed runs are not replayed.
  if (raw.schedule_type === "recurring" && raw.cron_expression) {
    patch.next_run = on
      ? computeNextRun(
          raw.cron_expression,
          new Date(),
          raw.timezone ?? undefined,
        )
      : null;
  }
  if (on && raw.status === "paused") {
    patch.status = "pending";
  }
  const { error } = await supabase
    .from("agent_tasks")
    .update(patch)
    .eq("id", row.id);
  if (error) {
    throw agentTaskWriteError(error);
  }
}

/** Await a Supabase write and throw its error. */
async function throwIfError(write: PromiseLike<{ error: unknown }>) {
  const { error } = await write;
  if (error) {
    throw error;
  }
}
