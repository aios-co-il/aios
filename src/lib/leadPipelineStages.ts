export { formatLeadStatusValidationError } from "@/hooks/leadPipelineStageErrors";

/** Virtual kanban bucket key (reserved in DB); not a real pipeline stage_key. */
export const LEAD_PIPELINE_UNASSIGNED_STAGE_KEY = "__aios_kanban_orphan__";

export const LEAD_PIPELINE_UNASSIGNED_LABEL = "לא משויך";

/** Stage ids sent to get_leads_by_stages (active columns plus the orphan bucket). */
export function leadKanbanRpcStageIds(
  activeStageKeys: ReadonlyArray<string>,
): Array<string> {
  return [...activeStageKeys, LEAD_PIPELINE_UNASSIGNED_STAGE_KEY];
}
