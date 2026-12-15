import type { MineTaskIdentity } from "./mineTask";

export type CampaignerBoardTask = {
  id?: string;
  campaigner_id?: string | null;
  sales_person_id?: string | null;
  created_by?: string | null;
  task_collaborators?: Array<{ campaigner_id?: string | null }> | null;
  collaborator_for_me?: boolean;
};

/** Split ids into batches small enough for one PostgREST `in` filter. */
export function chunkIds(ids: Array<string>, size = 80): Array<Array<string>> {
  const chunks: Array<Array<string>> = [];
  for (let i = 0; i < ids.length; i += size) {
    chunks.push(ids.slice(i, i + size));
  }
  return chunks;
}

/** Campaigner ids of the task's collaborators. */
export function taskCollaboratorCampaignerIds(
  task: Pick<CampaignerBoardTask, "task_collaborators">,
): Array<string> {
  return (task.task_collaborators || [])
    .map((row) => row.campaigner_id)
    .filter((id): id is string => Boolean(id));
}

/** Whether the campaigner is assigned to or collaborates on the task. */
export function taskTouchesCampaigner(
  task: CampaignerBoardTask,
  campaignerId: string,
): boolean {
  if (task.collaborator_for_me) {
    return true;
  }
  if (!campaignerId) {
    return false;
  }
  if (task.campaigner_id === campaignerId) {
    return true;
  }
  return taskCollaboratorCampaignerIds(task).includes(campaignerId);
}

/** Client-side guard for the board campaigner toolbar / dialog filter. */
export function matchesMineQueueTask(
  task: CampaignerBoardTask,
  mine: MineTaskIdentity,
  mode: "mine" | "mine_assigned",
): boolean {
  const campaignerIds = new Set(mine.campaignerIds);
  if (task.collaborator_for_me) {
    return true;
  }
  if (task.campaigner_id && campaignerIds.has(task.campaigner_id)) {
    return true;
  }
  if (taskCollaboratorCampaignerIds(task).some((id) => campaignerIds.has(id))) {
    return true;
  }
  if (
    mine.kind === "assigned" &&
    mine.salesPersonId &&
    task.sales_person_id === mine.salesPersonId
  ) {
    return true;
  }
  if (mode === "mine_assigned" && task.created_by === mine.userId) {
    return true;
  }
  if (mine.kind === "created_by" && task.created_by === mine.userId) {
    return true;
  }
  return false;
}
