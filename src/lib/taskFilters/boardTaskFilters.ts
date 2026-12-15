import {
  type CampaignerBoardTask,
  matchesMineQueueTask,
  taskCollaboratorCampaignerIds,
  taskTouchesCampaigner,
} from "./campaignerTaskMatch";
import type { MineTaskIdentity } from "./mineTask";
import { isMineQueueFilter } from "./taskFilterState";

/** Tasks matching the board toolbar campaigner filter (a person, or a mine queue). */
export function filterTasksByCampaignerBoardFilter<
  T extends CampaignerBoardTask,
>(
  tasks: Array<T>,
  campaignerFilter: string,
  mine?: MineTaskIdentity | null,
): Array<T> {
  if (campaignerFilter === "all") {
    return tasks;
  }
  if (campaignerFilter === "none") {
    return tasks.filter((task) => task.campaigner_id == null);
  }
  if (isMineQueueFilter(campaignerFilter)) {
    if (!mine) {
      return [];
    }
    const mode =
      campaignerFilter === "mine_assigned" ? "mine_assigned" : "mine";
    return tasks.filter((task) => matchesMineQueueTask(task, mine, mode));
  }
  return tasks.filter((task) => taskTouchesCampaigner(task, campaignerFilter));
}

/** View-as preview: only tasks owned by or assigned to the selected user. */
export function filterTasksForBoardUserPreview<T extends CampaignerBoardTask>(
  tasks: Array<T>,
  boardUserId: string,
  mine?: MineTaskIdentity | null,
): Array<T> {
  if (!boardUserId || !mine) {
    return [];
  }
  const campaignerIds = new Set(mine.campaignerIds);
  return tasks.filter((task) => {
    if (task.created_by === boardUserId) {
      return true;
    }
    if (task.collaborator_for_me) {
      return true;
    }
    if (task.campaigner_id && campaignerIds.has(task.campaigner_id)) {
      return true;
    }
    if (
      taskCollaboratorCampaignerIds(task).some((id) => campaignerIds.has(id))
    ) {
      return true;
    }
    if (
      mine.kind === "assigned" &&
      mine.salesPersonId &&
      task.sales_person_id === mine.salesPersonId
    ) {
      return true;
    }
    return false;
  });
}
