import { describe, expect, it } from "vitest";
import { buildKanbanDisplayStages } from "@/hooks/useKanbanDisplayStages";
import {
  LEAD_PIPELINE_UNASSIGNED_LABEL,
  LEAD_PIPELINE_UNASSIGNED_STAGE_KEY,
} from "./leadPipelineStages";

describe("kanban unassigned column", () => {
  const stages = [
    {
      id: "new",
      label: "חדש",
      color: "",
      bgClass: "",
      borderColor: "",
      hexColor: "",
    },
    {
      id: "contacted",
      label: "נוצר קשר",
      color: "",
      bgClass: "",
      borderColor: "",
      hexColor: "",
    },
  ];

  it("appends לא משויך when orphans exist and the stage filter allows it", () => {
    const result = buildKanbanDisplayStages({
      pipelineStages: stages,
      kanbanStageData: {
        [LEAD_PIPELINE_UNASSIGNED_STAGE_KEY]: { totalCount: 2 },
      },
      filterStageIds: [],
      stageFilterMode: "show",
    });
    expect(result.map((s) => s.id)).toContain(
      LEAD_PIPELINE_UNASSIGNED_STAGE_KEY,
    );
    expect(
      result.find((s) => s.id === LEAD_PIPELINE_UNASSIGNED_STAGE_KEY)?.label,
    ).toBe(LEAD_PIPELINE_UNASSIGNED_LABEL);
  });

  it("hides the column when the orphan count is zero", () => {
    const result = buildKanbanDisplayStages({
      pipelineStages: stages,
      kanbanStageData: {
        [LEAD_PIPELINE_UNASSIGNED_STAGE_KEY]: { totalCount: 0 },
      },
      filterStageIds: [],
      stageFilterMode: "show",
    });
    expect(result.map((s) => s.id)).not.toContain(
      LEAD_PIPELINE_UNASSIGNED_STAGE_KEY,
    );
  });
});
