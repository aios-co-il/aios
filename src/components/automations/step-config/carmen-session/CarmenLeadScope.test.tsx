import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CarmenLeadScope } from "./CarmenLeadScope";
import type { CarmenSessionSettings, CarmenWaConnection } from "./types";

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

  it("saves the first message as typed", () => {
    const onConfigChange = show(ready);
    fireEvent.change(screen.getByLabelText("הודעה ראשונה לליד חדש"), {
      target: { value: "היי {{name}}" },
    });
    expect(onConfigChange).toHaveBeenCalledWith(
      "carmen_lead_first_message",
      "היי {{name}}",
    );
  });
});
