import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { Tables, TablesInsert } from "../../_shared/database.types.ts";
import {
  type RecurringSlot,
  recurringDedupeKey,
  recurringSlotFor,
  rowDedupeKey,
} from "./agent-task-dedupe-key.ts";
import type { AgentTaskSummary } from "./create-agent-task-result.ts";
import { RECURRING_DEDUPE_INDEX } from "../../_shared/agent-task-dedupe-index.ts";

const TASK_COLUMNS =
  "id, title, status, schedule_type, scheduled_at, next_run, agent_id, created_by, cron_expression, timezone, result";

type ExistingAgentTask = AgentTaskSummary &
  Pick<
    Tables<"agent_tasks">,
    "agent_id" | "created_by" | "cron_expression" | "timezone" | "result"
  >;

type GuardOutcome = "dedupe_hit" | "race_conflict" | "blocked_scheduled_run";

/** Who is creating the task: a scheduled run (surface `task`) may not add recurring tasks. */
export type AgentTaskCreateCaller = {
  surface?: string | null;
  runningAgentTaskId?: string | null;
};

/**
 * Inserts the task unless it is a recurring schedule the caller already has.
 * The tenant on `task` comes from the trusted tool context, never model input.
 */
export async function insertAgentTaskOnce(
  supabase: DbClient,
  task: TablesInsert<"agent_tasks"> & { agent_id: string },
  caller: AgentTaskCreateCaller,
): Promise<{ row: AgentTaskSummary; deduped: boolean }> {
  if (task.schedule_type === "recurring" && caller.surface === "task") {
    logAgentTaskGuard("blocked_scheduled_run", task, caller);
    throw new Error(
      "בזמן הרצת משימה מתוזמנת אסור ליצור משימת agent חוזרת נוספת. המשימה כבר קיימת — בצעי את תוכן ההרצה הנוכחית בלבד.",
    );
  }
  const slot = recurringSlotFor(task);
  const key = slot ? await recurringDedupeKey(slot) : null;
  if (slot && key) {
    const existing = await findEnabledRecurringDuplicate(
      supabase,
      task.tenant_id,
      slot,
      key,
    );
    if (existing) {
      logAgentTaskGuard("dedupe_hit", task, caller, existing.id);
      return { row: existing, deduped: true };
    }
  }
  // Select-then-insert, not upsert: PostgREST onConflict cannot target a partial index.
  const { data, error } = await supabase
    .from("agent_tasks")
    .insert({ ...task, recurring_dedupe_key: key })
    .select(TASK_COLUMNS)
    .single();
  if (error) {
    if (
      key &&
      error.code === "23505" &&
      error.message.includes(RECURRING_DEDUPE_INDEX)
    ) {
      const winner = await raceWinner(supabase, task.tenant_id, key);
      logAgentTaskGuard("race_conflict", task, caller, winner.id);
      return { row: winner, deduped: true };
    }
    throw error;
  }
  return { row: data, deduped: false };
}

/**
 * The enabled recurring task already holding this slot. Each row's key is
 * computed from its own fields, so rows without a stored key match too.
 */
async function findEnabledRecurringDuplicate(
  supabase: DbClient,
  tenantId: string,
  slot: RecurringSlot,
  key: string,
): Promise<ExistingAgentTask | null> {
  const base = supabase
    .from("agent_tasks")
    .select(TASK_COLUMNS)
    .eq("tenant_id", tenantId)
    .eq("agent_id", slot.agentId)
    .eq("enabled", true)
    .eq("schedule_type", "recurring")
    .eq("cron_expression", slot.cronExpression);
  const { data, error } =
    slot.createdBy == null
      ? await base.is("created_by", null)
      : await base.eq("created_by", slot.createdBy);
  if (error) {
    throw error;
  }
  for (const row of data ?? []) {
    if ((await rowDedupeKey(row)) === key) {
      return row;
    }
  }
  return null;
}

/**
 * The enabled task that won a concurrent insert of `key`. A winner whose own
 * fields no longer hash to `key` holds a stale key, so it is not the caller's task.
 */
async function raceWinner(
  supabase: DbClient,
  tenantId: string,
  key: string,
): Promise<ExistingAgentTask> {
  const { data, error } = await supabase
    .from("agent_tasks")
    .select(TASK_COLUMNS)
    .eq("tenant_id", tenantId)
    .eq("recurring_dedupe_key", key)
    .eq("enabled", true)
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!data || (await rowDedupeKey(data)) !== key) {
    throw new Error(
      `agent_tasks ${data?.id ?? "(none)"} holds recurring_dedupe_key ${key} but does not match it; the reminder was not created`,
    );
  }
  return data;
}

/** One JSON log line per dedupe hit or blocked create, searchable in function logs. */
function logAgentTaskGuard(
  outcome: GuardOutcome,
  task: TablesInsert<"agent_tasks">,
  caller: AgentTaskCreateCaller,
  existingTaskId?: string,
): void {
  console.log(
    JSON.stringify({
      event: "agent_task_create_guard",
      outcome,
      tenant_id: task.tenant_id,
      agent_id: task.agent_id ?? null,
      existing_task_id: existingTaskId ?? null,
      running_task_id: caller.runningAgentTaskId ?? null,
    }),
  );
}
