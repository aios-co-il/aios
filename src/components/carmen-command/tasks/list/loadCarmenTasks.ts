import { selectWithFallback } from "./selectWithFallback";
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
  type AgentTaskSourceRow,
  type GoalSourceRow,
} from "@/lib/carmenTaskRows";

const AGENT_TASK_COLUMNS =
  "id, title, description, status, schedule_type, cron_expression, scheduled_at, enabled, last_run, run_count, priority, agent_id, task_mode, task_skills, result, created_at, updated_at, created_by";
const AGENT_TASK_V2_COLUMNS =
  `${AGENT_TASK_COLUMNS}, next_run, timezone, engine_model` as const;

const GOAL_COLUMNS =
  "id, title, description, status, due_date, progress_percent, parent_goal_id, created_at, updated_at";
const GOAL_ENGINE_COLUMNS =
  `${GOAL_COLUMNS}, priority, execution_mode, autonomous_mode, engine_status, objective, next_run_at, last_iteration_at, iteration_count, agent_id` as const;

/**
 * Every row of Carmen's task list for a tenant: agent tasks, goals, dev
 * tasks, system cron jobs (super admins only) and automation switches. A
 * source that fails to read shows nothing (or its defaults).
 */
export async function loadCarmenTasks(tenantId: string) {
  const [agentTasks, goals, devTasks, cronJobs, automations, heartbeat] =
    await Promise.all([
      selectWithFallback<AgentTaskSourceRow>([
        () =>
          supabase
            .from("agent_tasks")
            .select(`${AGENT_TASK_V2_COLUMNS}, ai_agents(name)`)
            .eq("tenant_id", tenantId)
            .order("created_at", { ascending: false })
            .limit(300),
        () =>
          supabase
            .from("agent_tasks")
            .select(`${AGENT_TASK_COLUMNS}, ai_agents(name)`)
            .eq("tenant_id", tenantId)
            .order("created_at", { ascending: false })
            .limit(300),
      ]).catch((error: unknown) => {
        console.error("[carmen-tasks] source read failed", error);
        return [];
      }),
      selectWithFallback<GoalSourceRow>([
        () =>
          supabase
            .from("goals")
            .select(GOAL_ENGINE_COLUMNS)
            .eq("tenant_id", tenantId)
            .order("updated_at", { ascending: false })
            .limit(200),
        () =>
          supabase
            .from("goals")
            .select(GOAL_COLUMNS)
            .eq("tenant_id", tenantId)
            .order("updated_at", { ascending: false })
            .limit(200),
      ]).catch((error: unknown) => {
        console.error("[carmen-tasks] source read failed", error);
        return [];
      }),
      Promise.resolve(
        supabase
          .from("dev_tasks")
          .select(
            "id, title, problem, status, priority, assigned_agent, pr_url, cursor_session_url, created_at, updated_at",
          )
          .eq("tenant_id", tenantId)
          .order("updated_at", { ascending: false })
          .limit(100),
      )
        .then((r) => (r.error ? [] : (r.data ?? [])))
        .catch((error: unknown) => {
          console.error("[carmen-tasks] source read failed", error);
          return [];
        }),
      // Super-admin only; everyone else simply doesn't see system jobs.
      Promise.resolve(supabase.rpc("list_system_cron_jobs"))
        .then((r) => (r.error ? [] : (r.data ?? [])))
        .catch((error: unknown) => {
          console.error("[carmen-tasks] source read failed", error);
          return [];
        }),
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
