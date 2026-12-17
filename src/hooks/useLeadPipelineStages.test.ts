import { describe, expect, it } from "vitest";
import {
  formatDeleteStageError,
  STAGE_HAS_ACTIVE_LEADS_ERROR,
} from "./leadPipelineStageErrors";

describe("formatDeleteStageError", () => {
  it("returns a Hebrew message when Postgres blocks deletion with 23503", () => {
    const postgrestError = {
      code: "23503",
      message:
        'Cannot delete pipeline stage "custom_1" while 3 active lead(s) are assigned to it',
    };

    expect(formatDeleteStageError(postgrestError)).toBe(
      STAGE_HAS_ACTIVE_LEADS_ERROR,
    );
  });

  it("falls back to the generic prefix for other errors", () => {
    expect(formatDeleteStageError(new Error("network failed"))).toBe(
      "שגיאה במחיקת שלב: network failed",
    );
  });
});
