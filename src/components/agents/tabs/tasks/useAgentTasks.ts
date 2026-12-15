import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { requireTenantId } from "@/lib/requireTenantId";

/**
 * The agent's tasks (newest first) and the writes on them: run one now,
 * delete one, or schedule a 2-minute test reminder.
 */
export function useAgentTasks(agentId: string, tenantId: string | null) {
  const qc = useQueryClient();
  const tasksQuery = useQuery({
    queryKey: ["agent-tasks", agentId],
    enabled: !!agentId,
    queryFn: () => listTasks(agentId),
  });

  /** Refetch the list after a write. */
  function invalidate() {
    qc.invalidateQueries({ queryKey: ["agent-tasks", agentId] });
  }

  const run = useMutation({
    mutationFn: runTask,
    onSuccess: () => {
      invalidate();
      toast.success("המשימה הופעלה");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: deleteTask,
    onSuccess: () => {
      invalidate();
      toast.success("נמחק");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const testReminder = useMutation({
    mutationFn: () => scheduleTestReminder(agentId, tenantId),
    onSuccess: () => {
      invalidate();
      toast.success("בדיקה תוזמנה ל-2 דקות מעכשיו. בדקי את הוואטסאפ.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return { tasksQuery, run, remove, testReminder, invalidate };
}

/** Read the agent's tasks, newest first. */
async function listTasks(agentId: string) {
  const { data, error } = await supabase
    .from("agent_tasks")
    .select("*")
    .eq("agent_id", agentId)
    .order("created_at", { ascending: false });
  if (error) {
    throw error;
  }
  return data ?? [];
}

/** Start one run of the task through run-agent-task. */
async function runTask(taskId: string) {
  const { error } = await supabase.functions.invoke("run-agent-task", {
    body: { task_id: taskId },
  });
  if (error) {
    throw error;
  }
}

/** Delete the task. */
async function deleteTask(taskId: string) {
  const { error } = await supabase
    .from("agent_tasks")
    .delete()
    .eq("id", taskId);
  if (error) {
    throw error;
  }
}

/** Schedule a task 2 minutes out that WhatsApps the current user a test line. */
async function scheduleTestReminder(agentId: string, tenantId: string | null) {
  const payload = {
    tenant_id: requireTenantId(tenantId),
    scheduled_at: new Date(Date.now() + 2 * 60 * 1000).toISOString(),
  };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { error } = await supabase.from("agent_tasks").insert({
    ...payload,
    agent_id: agentId,
    title: "🧪 בדיקת תזכורת (2 דקות)",
    description:
      "זוהי בדיקה אוטומטית של מנגנון התזכורות. שלחי הודעת WhatsApp למשתמש שיצר את הבדיקה: 'בדיקת תזכורת עובדת ✅'. השתמשי ב-send_whatsapp_via_gateway או send_message.",
    schedule_type: "once",
    status: "scheduled",
    created_by: user?.id ?? null,
  });
  if (error) {
    throw error;
  }
}
