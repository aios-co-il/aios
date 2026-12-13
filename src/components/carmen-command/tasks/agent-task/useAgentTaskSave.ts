import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { carmenTasksKey } from "../../useCarmenTasks";
import { assertTaskForm, buildAgentTaskPayload } from "./agentTaskPayload";
import { deleteAgentTask, writeAgentTask } from "./agentTaskWrites";
import type { AgentTaskFormState } from "./useAgentTaskForm";

/** Save (optionally run now) and delete for the task editor; both close it. */
export function useAgentTaskSave({
  tenantId,
  taskId,
  form,
  onDone,
}: {
  tenantId: string | null;
  taskId: string | null;
  form: AgentTaskFormState;
  onDone: () => void;
}) {
  const qc = useQueryClient();
  const { task, isNew, when, enabled, cron, cronOk, nextRun } = form;

  const save = useMutation({
    mutationFn: async (opts: { runNow?: boolean } = {}) => {
      assertTaskForm(tenantId, form, cronOk);
      const payload = buildAgentTaskPayload({
        form,
        task,
        isNew,
        cron,
        nextRun,
      });
      return writeAgentTask({
        tenantId,
        taskId,
        task,
        payload,
        when,
        enabled,
        runNow: opts.runNow,
      });
    },
    onSuccess: (_id, opts) => {
      qc.invalidateQueries({ queryKey: carmenTasksKey(tenantId) });
      qc.invalidateQueries({ queryKey: ["carmen-agent-task", taskId] });
      toast.success(
        opts?.runNow || (isNew && when === "now")
          ? "נשמר והופעל"
          : isNew
            ? "המשימה נוצרה"
            : "נשמר",
      );
      onDone();
    },
    onError: (e: any) => toast.error(e?.message ?? String(e)),
  });

  const remove = useMutation({
    mutationFn: () => deleteAgentTask(taskId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: carmenTasksKey(tenantId) });
      toast.success("המשימה נמחקה");
      onDone();
    },
    onError: (e: any) => toast.error(e?.message ?? String(e)),
  });

  return { save, remove };
}
