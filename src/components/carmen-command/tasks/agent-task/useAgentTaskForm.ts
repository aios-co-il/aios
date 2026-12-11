import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { computeNextRun } from "../../../../../supabase/functions/_shared/agent-task-schedule.ts";
import {
  DEFAULT_RECURRING,
  TASK_TEMPLATES,
  buildCron,
  isUsableCron,
  scheduleFromCron,
  type RecurringSchedule,
} from "@/lib/taskSchedulePresets";
import { useTenantAgents } from "../../useCarmenTasks";
import { MODES, toLocalInput, type When } from "./agentTaskFields";

const db = supabase as any;

export type AgentTaskFormState = ReturnType<typeof useAgentTaskForm>;

/**
 * The editor's state: the stored task (or template) it starts from, every
 * field, and the schedule they make. A new task defaults to Carmen.
 */
export function useAgentTaskForm({
  tenantId,
  taskId,
  templateKey,
  defaultRecurring,
}: {
  tenantId: string | null;
  taskId: string | null;
  templateKey?: string | null;
  defaultRecurring?: boolean;
}) {
  const { data: agents = [] } = useTenantAgents(tenantId);
  const carmen = agents.find((a) => /carmen|כרמן/i.test(a.name));

  const { data: task, isLoading } = useQuery({
    queryKey: ["carmen-agent-task", taskId],
    enabled: !!taskId,
    queryFn: async () => {
      const full = await db
        .from("agent_tasks")
        .select("*")
        .eq("id", taskId)
        .maybeSingle();
      if (full.error) {
        throw full.error;
      }
      return full.data as Record<string, any> | null;
    },
  });

  const template = TASK_TEMPLATES.find((t) => t.key === templateKey) ?? null;

  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [when, setWhen] = useState<When>(
    defaultRecurring ? "recurring" : "now",
  );
  const [at, setAt] = useState("");
  const [rec, setRec] = useState<RecurringSchedule>(DEFAULT_RECURRING);
  const [agentId, setAgentId] = useState<string>("");
  const [customEngine, setCustomEngine] = useState(false);
  const [engine, setEngine] = useState<string>("");
  const [mode, setMode] = useState("none");
  const [enabled, setEnabled] = useState(true);

  // Initialise from the existing task or the chosen template.
  useEffect(() => {
    if (task) {
      setTitle(task.title ?? "");
      setPrompt(task.description ?? "");
      const type = String(task.schedule_type ?? "once");
      if (["recurring", "daily", "weekly"].includes(type)) {
        setWhen("recurring");
        setRec(
          scheduleFromCron(
            task.cron_expression ||
              (type === "daily"
                ? "0 9 * * *"
                : type === "weekly"
                  ? "0 9 * * 0"
                  : null),
          ),
        );
      } else if (task.scheduled_at) {
        setWhen("at");
        setAt(toLocalInput(task.scheduled_at));
      } else {
        setWhen("now");
      }
      setAgentId(task.agent_id ?? "");
      setCustomEngine(Boolean(task.engine_model));
      setEngine(task.engine_model ?? "");
      setMode(
        task.task_mode && MODES.some((m) => m.value === task.task_mode)
          ? task.task_mode
          : "none",
      );
      setEnabled(task.enabled !== false);
    } else if (template) {
      setTitle(template.title);
      setPrompt(template.prompt);
      setWhen("recurring");
      setRec(scheduleFromCron(template.cron));
      setMode(template.mode ?? "none");
    }
  }, [task, template]);

  useEffect(() => {
    if (!agentId && carmen) {
      setAgentId(carmen.id);
    }
  }, [agentId, carmen]);

  const cron = when === "recurring" ? buildCron(rec) : null;
  const cronOk = cron ? isUsableCron(cron) : true;
  const nextRun = useMemo(
    () => (cron && cronOk ? computeNextRun(cron, new Date()) : null),
    [cron, cronOk],
  );
  const isNew = !taskId;

  return {
    agents,
    task,
    isLoading,
    template,
    title,
    setTitle,
    prompt,
    setPrompt,
    when,
    setWhen,
    at,
    setAt,
    rec,
    setRec,
    agentId,
    setAgentId,
    customEngine,
    setCustomEngine,
    engine,
    setEngine,
    mode,
    setMode,
    enabled,
    setEnabled,
    cron,
    cronOk,
    nextRun,
    isNew,
  };
}
