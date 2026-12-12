import { supabase } from "@/integrations/supabase/client";
import { getCronMeta } from "@/lib/cronJobsCatalog";
import { mapAutomations } from "@/lib/carmenAutomations";
import { mapSettingsAutomations } from "@/lib/carmenSettingsAutomations";
import { requireTenantId } from "@/lib/requireTenantId";
import { loadAutomationSettings } from "../automationSwitch";
import {
  loadHeartbeatAutomations,
  type HeartbeatAutomationRow,
} from "../heartbeatAutomationSwitch";
import {
  mapAgentTask,
  mapCronJob,
  mapDevTask,
  mapGoal,
  type CarmenTaskRow,
} from "@/lib/carmenTaskRows";

type Row = Record<string, unknown>;
type ReadError = { message?: string; code?: string };
type ReadResult = { data: Array<Row> | null; error: ReadError | null };
/** The query steps this loader uses on one table read. */
type TableRead = Promise<ReadResult> & {
  eq(column: string, value: string): TableRead;
  order(column: string, options: { ascending: boolean }): TableRead;
  limit(count: number): TableRead;
};
/** Reads by table name: column sets differ per environment (see selectWithFallback). */
const db = supabase as unknown as {
  from(table: string): { select(columns: string): TableRead };
  rpc(name: string): Promise<ReadResult>;
};

const AGENT_TASK_COLUMNS =
  "id, title, description, status, schedule_type, cron_expression, scheduled_at, enabled, last_run, run_count, priority, agent_id, task_mode, task_skills, result, created_at, updated_at, created_by";
const AGENT_TASK_V2_COLUMNS = `${AGENT_TASK_COLUMNS}, next_run, timezone, engine_model`;

const GOAL_COLUMNS =
  "id, title, description, status, due_date, progress_percent, parent_goal_id, created_at, updated_at";
const GOAL_ENGINE_COLUMNS = `${GOAL_COLUMNS}, priority, execution_mode, autonomous_mode, engine_status, objective, next_run_at, last_iteration_at, iteration_count, agent_id`;

/** Select with a fallback for environments that don't have newer columns yet. */
async function selectWithFallback(
  table: string,
  columns: Array<string>,
  build: (q: TableRead) => TableRead,
) {
  let lastError: ReadError | null = null;
  for (const cols of columns) {
    const { data, error } = await build(db.from(table).select(cols));
    if (!error) {
      return data ?? [];
    }
    lastError = error;
    // 42703 = undefined column; PGRST204/PGRST200 = schema cache misses.
    if (
      !/column|schema cache|42703|PGRST2/i.test(
        String(error.message ?? error.code),
      )
    ) {
      break;
    }
  }
  throw lastError;
}

/**
 * Every row of Carmen's task list for a tenant: agent tasks, goals, dev
 * tasks, system cron jobs (super admins only) and automation switches. A
 * source that fails to read shows nothing (or its defaults).
 */
export async function loadCarmenTasks(tenantId: string) {
  const [agentTasks, goals, devTasks, cronJobs, automations, heartbeat] =
    await Promise.all([
      selectWithFallback(
        "agent_tasks",
        [
          `${AGENT_TASK_V2_COLUMNS}, ai_agents(name)`,
          `${AGENT_TASK_COLUMNS}, ai_agents(name)`,
        ],
        (q) =>
          q
            .eq("tenant_id", tenantId)
            .order("created_at", { ascending: false })
            .limit(300),
      ).catch(() => []),
      selectWithFallback("goals", [GOAL_ENGINE_COLUMNS, GOAL_COLUMNS], (q) =>
        q
          .eq("tenant_id", tenantId)
          .order("updated_at", { ascending: false })
          .limit(200),
      ).catch(() => []),
      db
        .from("dev_tasks")
        .select(
          "id, title, problem, status, priority, assigned_agent, pr_url, cursor_session_url, created_at, updated_at",
        )
        .eq("tenant_id", tenantId)
        .order("updated_at", { ascending: false })
        .limit(100)
        .then((r) => (r.error ? [] : (r.data ?? [])))
        .catch(() => []),
      // Super-admin only; everyone else simply doesn't see system jobs.
      db
        .rpc("list_system_cron_jobs")
        .then((r) => (r.error ? [] : (r.data ?? [])))
        .catch(() => []),
      // A failed read shows every automation as on, the stored default.
      loadAutomationSettings(requireTenantId(tenantId)).catch((e: unknown) => {
        console.error("[carmen-tasks] automation switches read failed", e);
        return [];
      }),
      // A failed read shows the cards with the table defaults.
      loadHeartbeatAutomations(requireTenantId(tenantId)).catch(
        (e: unknown): HeartbeatAutomationRow => {
          console.error("[carmen-tasks] heartbeat settings read failed", e);
          return { fields: null, updatedAt: null };
        },
      ),
    ]);

  const rows: Array<CarmenTaskRow> = [
    ...agentTasks
      // Anomaly alerts are notifications, not tasks Carmen runs.
      .filter((t) => t.task_mode !== "anomaly_alert")
      .map(mapAgentTask),
    ...goals.map(mapGoal),
    ...devTasks.map(mapDevTask),
    ...cronJobs.map((j) => mapCronJob(j, getCronMeta(String(j.jobname)))),
    ...mapAutomations(automations),
    ...mapSettingsAutomations(heartbeat.fields, heartbeat.updatedAt),
  ];
  return {
    rows,
    systemJobsVisible: cronJobs.length > 0,
  };
}
