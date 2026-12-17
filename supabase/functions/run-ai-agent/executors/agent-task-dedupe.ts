import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { Tables, TablesInsert } from "../../_shared/database.types.ts";
import {
  type RecurringSlot,
  recurringDedupeKey,
  recurringSlotFor,
} from "./agent-task-dedupe-key.ts";
import type { AgentTaskSummary } from "./create-agent-task-result.ts";

/** Partial unique index over (tenant_id, recurring_dedupe_key) WHERE enabled. */
export const RECURRING_DEDUPE_INDEX = "agent_tasks_recurring_dedupe_uniq";

const TASK_COLUMNS =
  "id, title, status, schedule_type, scheduled_at, next_run, cron_expression, timezone, result, recurring_dedupe_key";

type ExistingAgentTask = AgentTaskSummary &
  Pick<
    Tables<"agent_tasks">,
    "cron_expression" | "timezone" | "result" | "recurring_dedupe_key"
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
      const winner = await findEnabledTaskByDedupeKey(
        supabase,
        task.tenant_id,
        key,
      );
      if (winner) {
        logAgentTaskGuard("race_conflict", task, caller, winner.id);
        return { row: winner, deduped: true };
      }
    }
    throw error;
  }
  return { row: data, deduped: false };
}

/**
 * The enabled recurring task already holding this slot. Rows created before
 * recurring_dedupe_key existed have no key, so theirs is computed here.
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
    const rowKey =
      row.recurring_dedupe_key ??
      (await recurringDedupeKey({
        ...slot,
        timezone: row.timezone,
        result: row.result,
        title: row.title,
      }));
    if (rowKey === key) {
      return row;
    }
  }
  return null;
}

/** The enabled task that won a concurrent insert of the same key. */
async function findEnabledTaskByDedupeKey(
  supabase: DbClient,
  tenantId: string,
  key: string,
): Promise<ExistingAgentTask | null> {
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
