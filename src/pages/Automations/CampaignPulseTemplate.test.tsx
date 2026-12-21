import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CampaignPulseTemplate } from "./CampaignPulseTemplate";
import { isAutomationTrigger } from "@/components/automations/automationTriggers";

describe("CampaignPulseTemplate", () => {
  it("hides creation for the unsupported daily trigger", () => {
    render(<CampaignPulseTemplate onCreate={vi.fn()} pending={false} />);

    expect(screen.queryByRole("button")).toBeNull();
    expect(isAutomationTrigger("scheduled_daily")).toBe(false);
    expect(isAutomationTrigger("lead_created")).toBe(true);
  });
});
