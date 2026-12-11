import type { Dispatch, SetStateAction } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { resolveNewTaskAgency } from "@/lib/taskBoardAgency";

import type { Task } from "../taskTypes";
import type { NewBoardTask } from "./buildTaskInsert";
import { createBoardTask, type CreatedBoardTask } from "./createBoardTask";

export interface AddTaskContext {
  tenantId: string | null | undefined;
  clientsList: Array<{ id: string; agency_id: string | null }> | undefined;
  selectedAgency: string | null;
  firstAgencyId: string | undefined;
  primaryCampaignerId: string | null;
  mySalesPersonId: string | null;
  boardUserId: string | null;
  isViewingAs: boolean;
  authenticatedUserId: string | null | undefined;
  setLocalTasks: Dispatch<SetStateAction<Array<Task>>>;
}

/** The board's add-task mutation, shown on the board at once. */
export function useAddTask(context: AddTaskContext) {
  const queryClient = useQueryClient();
  const { tenantId, setLocalTasks } = context;

  return useMutation({
    mutationFn: async (task: NewBoardTask) => {
      if (!tenantId) {
        throw new Error("TENANT_NOT_READY");
      }
      // A task attached to a client must carry that client's agency, otherwise
      // it shows up under whichever agency the header happened to be on.
      const agencyId = resolveNewTaskAgency({
        clientAgencyId: task.clientId
          ? context.clientsList?.find((client) => client.id === task.clientId)
              ?.agency_id
          : null,
        selectedAgency: context.selectedAgency,
        fallbackAgencyId: context.firstAgencyId,
      });
      if (!agencyId) {
        throw new Error("NO_AGENCY");
      }
      return createBoardTask(task, {
        tenantId,
        agencyId,
        boardUserId: context.boardUserId,
        impersonatedBy:
          context.isViewingAs && context.authenticatedUserId
            ? context.authenticatedUserId
            : null,
        assignedCampaignerId: task.campaignerId ?? context.primaryCampaignerId,
        assignedSalesPersonId: context.mySalesPersonId,
      });
    },
    onSuccess: (result: CreatedBoardTask) => {
      const fanOutCount =
        result && "fanOutCount" in result ? result.fanOutCount : null;
      const newTask =
        result && "fanOutCount" in result ? result.newTask : result;

      // Optimistic add so the user sees it immediately even if filters are restrictive
      if (newTask) {
        setLocalTasks((prev) =>
          prev.some((t) => t.id === newTask.id)
            ? prev
            : [newTask as Task, ...prev],
        );
      }

      queryClient.invalidateQueries({ queryKey: ["tasks", tenantId] });
      queryClient.invalidateQueries({
        queryKey: ["calendar-events-weekly", tenantId],
      });
      toast.success(
        fanOutCount
          ? `נוצרו ${fanOutCount} משימות חוזרות — אחת לכל איש צוות`
          : "משימה נוספה",
      );
    },
    onError: (error) => {
      console.error("[addTask] failed", error);
      toastAddTaskError((error as { message?: string } | null)?.message);
    },
  });
}

/** Explains why a task could not be added. */
function toastAddTaskError(msg: string | undefined) {
  if (msg === "TENANT_NOT_READY") {
    toast.error("המערכת עדיין נטענת, נסי שוב בעוד רגע");
    return;
  }
  if (msg === "NO_AGENCY") {
    toast.error("לא נמצאה סוכנות בארגון – אי אפשר להוסיף משימה");
    return;
  }
  if (msg && /recurrence_/i.test(msg)) {
    toast.error(
      "עמודות משימה חוזרת עדיין לא זמינות בדאטהבייס — אפשר להוסיף משימה רגילה בינתיים",
    );
    return;
  }
  toast.error(msg ? `שגיאה בהוספת משימה: ${msg}` : "שגיאה בהוספת משימה");
}
