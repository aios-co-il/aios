import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { CarmenAutomationsList } from "./CarmenAutomationsList";

const update = vi.fn<(values: unknown) => void>();

const rows: Record<string, unknown> = {
  automations: [
    {
      id: "a1",
      name: "שיחת כרמן",
      description: null,
      active: true,
      trigger_type: "whatsapp_message_received",
      configuration: { carmen_session_mode: true, trigger_keyword: "ישן" },
    },
    {
      id: "a2",
      name: "אוטומציה אחרת",
      description: null,
      active: true,
      trigger_type: "lead_created",
      configuration: {},
    },
  ],
  automation_flow_steps: [
    {
      automation_id: "a1",
      step_type: "trigger",
      configuration: {
        trigger_keywords: ["כרמן", "היי"],
        carmen_integration_id: "int-1",
      },
    },
  ],
  tenant_integrations: [
    {
      id: "int-1",
      integration_type: "manus_wa",
      display_name: "הקו של דוד",
      instance_id: null,
      settings: {},
    },
  ],
};

/** A query chain that resolves to the table's rows, or records an update. */
function chain(table: string) {
  const result = Promise.resolve({ data: rows[table], error: null });
  const q = {
    select: () => q,
    eq: () => q,
    in: () => result,
    order: () => result,
    then: (resolve: (v: unknown) => unknown) => result.then(resolve),
    update: (values: unknown) => {
      update(values);
      return q;
    },
  };
  return q;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (table: string) => chain(table) },
}));
vi.mock("@/components/automations/FlowEditor", () => ({
  default: () => <div>flow editor</div>,
}));

describe("CarmenAutomationsList", () => {
  it("lists Carmen automations with trigger keywords and connection", async () => {
    render(withTestQuery(<CarmenAutomationsList tenantId="t1" />));

    expect(await screen.findByText("שיחת כרמן")).toBeInTheDocument();
    expect(screen.queryByText("אוטומציה אחרת")).not.toBeInTheDocument();
    expect(screen.getByText("כרמן")).toBeInTheDocument();
    expect(screen.getByText("היי")).toBeInTheDocument();
    expect(screen.queryByText("ישן")).not.toBeInTheDocument();
    expect(screen.getByText("מאנוס — הקו של דוד")).toBeInTheDocument();
  });

  it("pauses an automation from its switch", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<CarmenAutomationsList tenantId="t1" />));

    await user.click(
      await screen.findByRole("switch", { name: "הפעלה של שיחת כרמן" }),
    );

    expect(update).toHaveBeenCalledWith({ active: false });
  });
});
