import { describe, expect, it } from "vitest";
import { Constants } from "@/integrations/supabase/types";
import {
  ADD_AUTOMATION_TRIGGER_OPTIONS,
  EDIT_AUTOMATION_TRIGGER_OPTIONS,
} from "./automationTriggerOptions";

describe("automation form trigger choices", () => {
  it("offers only storable primary triggers in both forms", () => {
    for (const options of [
      ADD_AUTOMATION_TRIGGER_OPTIONS,
      EDIT_AUTOMATION_TRIGGER_OPTIONS,
    ]) {
      expect(options.map((option) => option.value)).not.toContain(
        "task_collaborator_added",
      );
      expect(options.map((option) => option.value)).not.toContain(
        "task_update_added",
      );
      expect(options.map((option) => option.value)).not.toContain(
        "report_alert_triggered",
      );
      for (const option of options) {
        expect(Constants.public.Enums.automation_trigger).toContain(
          option.value,
        );
      }
    }
  });
  it("retains each form's existing supported trigger choices", () => {
    expect(
      ADD_AUTOMATION_TRIGGER_OPTIONS.map((option) => option.value),
    ).toContain("meeting_day_after");
    expect(
      EDIT_AUTOMATION_TRIGGER_OPTIONS.map((option) => option.value),
    ).not.toContain("meeting_day_after");
    expect(
      EDIT_AUTOMATION_TRIGGER_OPTIONS.map((option) => option.value),
    ).toContain("lead_created");
  });
});
