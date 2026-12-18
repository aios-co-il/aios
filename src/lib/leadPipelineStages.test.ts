import { describe, expect, it } from "vitest";
import {
  LEAD_PIPELINE_UNASSIGNED_STAGE_KEY,
  leadKanbanRpcStageIds,
} from "./leadPipelineStages";

describe("leadKanbanRpcStageIds", () => {
  it("appends the unassigned bucket to active stage keys", () => {
    expect(leadKanbanRpcStageIds(["new", "contacted"])).toStrictEqual([
      "new",
      "contacted",
      LEAD_PIPELINE_UNASSIGNED_STAGE_KEY,
    ]);
  });
});
