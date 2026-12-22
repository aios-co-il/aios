import type { Database, Tables } from "@/integrations/supabase/types";

export type AgentTaskSourceRow = Partial<Tables<"agent_tasks">> & {
  ai_agents?: { name: string } | null;
};
export type GoalSourceRow = Partial<Tables<"goals">>;
export type DevTaskSourceRow = Partial<Tables<"dev_tasks">>;
export type CronJobSourceRow = Partial<
  Database["public"]["Functions"]["list_system_cron_jobs"]["Returns"][number]
>;

export type CarmenTaskRowSource =
  | { source: "agent_tasks"; raw: AgentTaskSourceRow }
  | { source: "goals"; raw: GoalSourceRow }
  | { source: "dev_tasks"; raw: DevTaskSourceRow }
  | { source: "cron_job"; raw: CronJobSourceRow }
  | { source: "automation"; raw: { automation_key: string; enabled: boolean } };
