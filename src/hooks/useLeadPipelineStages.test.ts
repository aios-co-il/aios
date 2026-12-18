import { describe, expect, it } from "vitest";
import {
  formatDeleteStageError,
  formatLeadStatusValidationError,
  formatPipelineStageGuardError,
  formatUpdateStageError,
} from "./leadPipelineStageErrors";

describe("formatLeadStatusValidationError", () => {
  it("returns Hebrew for invalid pipeline status 23514", () => {
    const postgrestError = {
      code: "23514",
      message:
        'Lead status "bogus" is not an active pipeline stage for tenant 00000000-0000-0000-0000-000000000001',
    };

    expect(formatLeadStatusValidationError(postgrestError)).toBe(
      'הסטטוס "bogus" אינו שלב פעיל בצנרת הלידים. בחרו שלב מהרשימה.',
    );
  });
});

describe("formatPipelineStageGuardError", () => {
  it("returns a Hebrew message naming the stage and lead count for 23503", () => {
    const postgrestError = {
      code: "23503",
      message:
        'Cannot delete pipeline stage "custom_1" while 3 active lead(s) are assigned to it',
    };

    expect(formatPipelineStageGuardError(postgrestError)).toBe(
      'לא ניתן לשנות את השלב "custom_1" — יש בו 3 לידים פעילים. יש להעביר אותם לשלב אחר לפני כן.',
    );
  });

  it("returns null for unrelated errors", () => {
    expect(formatPipelineStageGuardError(new Error("network"))).toBeNull();
  });
});

describe("formatDeleteStageError", () => {
  it("uses the guard formatter for 23503", () => {
    const postgrestError = {
      code: "23503",
      message:
        'Cannot modify or deactivate pipeline stage "x" while 1 active lead(s) are assigned to it',
    };

    expect(formatDeleteStageError(postgrestError)).toContain('השלב "x"');
  });

  it("falls back to the generic prefix for other errors", () => {
    expect(formatDeleteStageError(new Error("network failed"))).toBe(
      "שגיאה במחיקת שלב: network failed",
    );
  });
});

describe("formatUpdateStageError", () => {
  it("maps modify/deactivate guard failures to Hebrew", () => {
    const postgrestError = {
      code: "23503",
      message:
        'Cannot modify or deactivate pipeline stage "stale" while 2 active lead(s) are assigned to it',
    };

    expect(formatUpdateStageError(postgrestError)).toContain('השלב "stale"');
    expect(formatUpdateStageError(postgrestError)).toContain("2 לידים");
  });
});
