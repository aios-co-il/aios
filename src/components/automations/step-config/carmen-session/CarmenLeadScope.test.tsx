import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CarmenLeadScope } from "./CarmenLeadScope";
import type { CarmenSessionSettings, CarmenWaConnection } from "./types";

vi.mock("@/hooks/useLeadStatuses", () => ({
  useLeadStatuses: () => ({
    activeStatuses: [
      { status_key: "follow_up", label: "פולואפ אוטומטי" },
      { status_key: "no_answer", label: "אין מענה" },
    ],
  }),
}));

const ownLine: CarmenWaConnection = {
  id: "line-1",
  tenant_id: "org",
  integration_type: "manus_wa",
  settings: {},
  user_id: null,
  instance_id: null,
  display_name: "הקו שלנו",
  shared_from_tenant_name: null,
};

function show(
  configuration: CarmenSessionSettings,
  connection: Partial<CarmenWaConnection> = {},
) {
  const onConfigChange = vi.fn();
  render(
    <CarmenLeadScope
      configuration={configuration}
      onConfigChange={onConfigChange}
      connections={[{ ...ownLine, ...connection }]}
    />,
  );
  return onConfigChange;
}

const ready = { agent_id: "a-1", carmen_integration_id: "line-1" };

describe("CarmenLeadScope", () => {
  it("has no warning with an agent and the org's own gateway line", () => {
    show(ready);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("limits the answers to the chosen statuses", () => {
    const onConfigChange = show({
      ...ready,
      carmen_lead_response_statuses: ["no_answer"],
    });
    fireEvent.click(screen.getByLabelText("פולואפ אוטומטי"));
    expect(onConfigChange).toHaveBeenCalledWith(
      "carmen_lead_response_statuses",
      ["no_answer", "follow_up"],
    );
  });

  it("asks for an agent", () => {
    show({ ...ready, agent_id: "" });
    expect(screen.getByRole("alert")).toHaveTextContent("יש לבחור סוכן");
  });

  it.each([
    ["no line", { carmen_integration_id: "" }, {}],
    ["a shared line", {}, { shared_from_tenant_name: "ארגון אחר" }],
    ["a Green API line", {}, { integration_type: "green_api" }],
  ])("asks for the org's own gateway line: %s", (_name, config, connection) => {
    show({ ...ready, ...config }, connection);
    expect(screen.getByRole("alert")).toHaveTextContent("קו גייטווי");
  });

  it.each([
    ["הודעה ראשונה לליד חדש", "carmen_lead_first_message"],
    ["פולואפ אחרי שעה", "carmen_lead_follow_up_hour"],
    ["פולואפ אחרי יום", "carmen_lead_follow_up_day"],
    ["פולואפ אחרי 3 ימים (אחרון)", "carmen_lead_follow_up_three_days"],
    ["תזכורת יום לפני פגישה", "carmen_lead_meeting_reminder"],
  ])("saves %s as typed", (label, setting) => {
    const onConfigChange = show(ready);
    fireEvent.change(screen.getByLabelText(label), {
      target: { value: "היי {{name}}" },
    });
    expect(onConfigChange).toHaveBeenCalledWith(setting, "היי {{name}}");
  });
});
