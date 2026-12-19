import { useEffect, useMemo } from "react";
import {
  LEAD_PIPELINE_UNASSIGNED_LABEL,
  LEAD_PIPELINE_UNASSIGNED_STAGE_KEY,
} from "@/lib/leadPipelineStages";
import {
  leadMatchesStageFilter,
  type LeadValueFilterMode,
} from "@/lib/leadStageFilter";

export type KanbanPipelineStage = {
  id: string;
  label: string;
  color: string;
  bgClass: string;
  borderColor: string;
  hexColor: string;
};

const UNASSIGNED_KANBAN_STAGE: KanbanPipelineStage = {
  id: LEAD_PIPELINE_UNASSIGNED_STAGE_KEY,
  label: LEAD_PIPELINE_UNASSIGNED_LABEL,
  color: "bg-amber-100 dark:bg-amber-900",
  bgClass:
    "bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100 border-amber-400",
  borderColor: "border-amber-500",
  hexColor: "#f59e0b",
};

export function buildKanbanDisplayStages({
  pipelineStages,
  kanbanStageData,
  stageCountMap,
  filterStageIds,
  stageFilterMode,
}: {
  pipelineStages: ReadonlyArray<KanbanPipelineStage>;
  kanbanStageData?: Record<string, { totalCount: number }> | null;
  stageCountMap?: Record<string, number> | null;
  filterStageIds: ReadonlyArray<string>;
  stageFilterMode: LeadValueFilterMode;
}): ReadonlyArray<KanbanPipelineStage> {
  const kanbanStages = pipelineStages.filter((stage) =>
    leadMatchesStageFilter(stage.id, filterStageIds, stageFilterMode),
  );
  const orphanCount =
    kanbanStageData?.[LEAD_PIPELINE_UNASSIGNED_STAGE_KEY]?.totalCount ??
    stageCountMap?.[LEAD_PIPELINE_UNASSIGNED_STAGE_KEY] ??
    0;
  const showUnassigned =
    orphanCount > 0 &&
    leadMatchesStageFilter(
      LEAD_PIPELINE_UNASSIGNED_STAGE_KEY,
      filterStageIds,
      stageFilterMode,
    );
  if (showUnassigned) {
    return [...kanbanStages, UNASSIGNED_KANBAN_STAGE];
  }
  return kanbanStages;
}

export function useKanbanDisplayStages({
  pipelineStages,
  kanbanStageData,
  stageCountMap,
  filterStageIds,
  stageFilterMode,
  selectedMobileStage,
  setSelectedMobileStage,
}: {
  pipelineStages: ReadonlyArray<KanbanPipelineStage>;
  kanbanStageData?: Record<string, { totalCount: number }> | null;
  stageCountMap?: Record<string, number> | null;
  filterStageIds: ReadonlyArray<string>;
  stageFilterMode: LeadValueFilterMode;
  selectedMobileStage: string;
  setSelectedMobileStage: (stageId: string) => void;
}): ReadonlyArray<KanbanPipelineStage> {
  const displayStages = useMemo(
    () =>
      buildKanbanDisplayStages({
        pipelineStages,
        kanbanStageData,
        stageCountMap,
        filterStageIds,
        stageFilterMode,
      }),
    [
      pipelineStages,
      kanbanStageData,
      stageCountMap,
      filterStageIds,
      stageFilterMode,
    ],
  );

  useEffect(() => {
    if (displayStages.length === 0) {
      return;
    }
    if (!displayStages.some((stage) => stage.id === selectedMobileStage)) {
      setSelectedMobileStage(displayStages[0].id);
    }
  }, [displayStages, selectedMobileStage, setSelectedMobileStage]);

  return displayStages;
}
