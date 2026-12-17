/** Kanban bucket for leads whose status is not an active pipeline stage of their tenant. */
export const LEAD_PIPELINE_UNASSIGNED_STAGE_KEY = "unassigned";

export const LEAD_PIPELINE_UNASSIGNED_LABEL = "לא משויך";

/** Stage ids sent to get_leads_by_stages (active columns plus the orphan bucket). */
export function leadKanbanRpcStageIds(
  activeStageKeys: ReadonlyArray<string>,
): Array<string> {
  return [...activeStageKeys, LEAD_PIPELINE_UNASSIGNED_STAGE_KEY];
}
