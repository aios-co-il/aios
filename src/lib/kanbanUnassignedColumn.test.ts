import { describe, expect, it } from "vitest";
import {
  LEAD_PIPELINE_UNASSIGNED_LABEL,
  LEAD_PIPELINE_UNASSIGNED_STAGE_KEY,
} from "./leadPipelineStages";
import { leadMatchesStageFilter } from "./leadStageFilter";

function buildDisplayStages(
  stages: ReadonlyArray<{ id: string; label: string }>,
  orphanCount: number,
  filterStageIds: ReadonlyArray<string>,
) {
  const filtered = stages.filter((stage) =>
    leadMatchesStageFilter(stage.id, filterStageIds, "show"),
  );
  const showUnassigned =
    orphanCount > 0 &&
    leadMatchesStageFilter(
      LEAD_PIPELINE_UNASSIGNED_STAGE_KEY,
      filterStageIds,
      "show",
    );
  if (showUnassigned) {
    return [
      ...filtered,
      {
        id: LEAD_PIPELINE_UNASSIGNED_STAGE_KEY,
        label: LEAD_PIPELINE_UNASSIGNED_LABEL,
      },
    ];
  }
  return filtered;
}

describe("kanban unassigned column", () => {
  const stages = [
    { id: "new", label: "חדש" },
    { id: "contacted", label: "נוצר קשר" },
  ];

  it("appends לא משויך when orphans exist and the stage filter allows it", () => {
    const result = buildDisplayStages(stages, 2, []);
    expect(result.map((s) => s.id)).toContain(
      LEAD_PIPELINE_UNASSIGNED_STAGE_KEY,
    );
    expect(
      result.find((s) => s.id === LEAD_PIPELINE_UNASSIGNED_STAGE_KEY)?.label,
    ).toBe(LEAD_PIPELINE_UNASSIGNED_LABEL);
  });

  it("hides the column when the orphan count is zero", () => {
    const result = buildDisplayStages(stages, 0, []);
    expect(result.map((s) => s.id)).not.toContain(
      LEAD_PIPELINE_UNASSIGNED_STAGE_KEY,
    );
  });
});
