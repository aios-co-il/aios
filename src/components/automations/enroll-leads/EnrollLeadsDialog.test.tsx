import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { withTestQuery } from "@/test/withTestQuery";

import { EnrollLeadsDialog } from "./EnrollLeadsDialog";
import type { EnrollLead } from "./enrollLeads";

const invoke = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: (...args: Array<unknown>) => invoke(...args) },
  },
}));

vi.mock("@/hooks/useLeadPipelineStages", () => ({
  useLeadPipelineStages: () => ({
    activeStages: [{ stage_key: "proposal_sent", label: "נשלח הסכם לחתימה" }],
  }),
}));

vi.mock("@/hooks/useLeadStatuses", () => ({
  useLeadStatuses: () => ({
    activeStatuses: [{ status_key: "not_relevant", label: "לא רלוונטי" }],
  }),
}));

const candidates = {
  leads: [
    lead("a", "דנה", null),
    lead("b", "יוסי", "not_relevant"),
    lead("c", "רונית", null),
  ],
  reachedLeadIds: new Set(["c"]),
};

vi.mock("./useEnrollCandidates", () => ({
  ENROLL_CANDIDATES_KEY: "enroll-candidates",
  useEnrollCandidates: () => ({
    data: candidates,
    isLoading: false,
    error: null,
  }),
}));

/** A lead in the agreement stage. */
function lead(
  id: string,
  contact_name: string,
  response_status: string | null,
): EnrollLead {
  return {
    id,
    tenant_id: "t1",
    status: "proposal_sent",
    response_status,
    contact_name,
    company_name: "",
    phone: null,
    email: null,
    agency_id: null,
    sales_person_id: null,
  };
}

/** Renders the dialog open on the agreement stage. */
function renderDialog() {
  render(
    withTestQuery(
      <EnrollLeadsDialog
        open
        onOpenChange={vi.fn()}
        automationId="auto-1"
        defaultStage="proposal_sent"
      />,
    ),
  );
}

describe("EnrollLeadsDialog", () => {
  beforeEach(() => {
    invoke.mockReset();
    invoke.mockResolvedValue({
      data: { results: [{ success: true }] },
      error: null,
    });
  });

  it("hides not-relevant leads and leaves leads the flow already reached unticked", () => {
    renderDialog();

    expect(screen.queryByText("יוסי")).toBeNull();
    expect(screen.getByText("כבר עבר את הפלואו")).toBeTruthy();
    expect(screen.getByRole("button", { name: "הכנס 1 לידים" })).toBeTruthy();
  });

  it("runs the flow once for each ticked lead after the second confirm", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole("button", { name: "הכנס 1 לידים" }));
    expect(invoke).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "כן, הכנס" }));

    await waitFor(() =>
      expect(screen.getByText("נכנסו לפלואו: 1")).toBeTruthy(),
    );
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledWith("trigger-automation", {
      body: expect.objectContaining({
        automationId: "auto-1",
        data: expect.objectContaining({
          lead_id: "a",
          new_status: "proposal_sent",
        }),
      }),
    });
  });

  it("asks to confirm again after the selection changes", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole("button", { name: "הכנס 1 לידים" }));
    await user.click(screen.getByRole("checkbox", { checked: false }));

    expect(screen.getByRole("button", { name: "הכנס 2 לידים" })).toBeTruthy();
    expect(invoke).not.toHaveBeenCalled();
  });

  it("warns that a ticked lead the flow already reached gets the messages again", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole("checkbox", { checked: false }));
    await user.click(screen.getByRole("button", { name: "הכנס 2 לידים" }));

    expect(
      screen.getByText(/1 מהם כבר עברו את הפלואו ויקבלו את ההודעות שוב/),
    ).toBeTruthy();
  });

  it("counts a failed call as failed", async () => {
    invoke.mockResolvedValue({ data: null, error: new Error("boom") });
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole("button", { name: "הכנס 1 לידים" }));
    await user.click(screen.getByRole("button", { name: "כן, הכנס" }));

    await waitFor(() => expect(screen.getByText("נכשלו: 1")).toBeTruthy());
  });
});
