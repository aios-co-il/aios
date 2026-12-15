import { describe, expect, it } from "vitest";

import {
  eligibleLeads,
  enrollmentPayload,
  initialSelection,
  runOutcome,
  triggerStage,
  type EnrollLead,
} from "./enrollLeads";

/** A lead in the agreement stage with the given response status. */
function lead(id: string, response_status: string | null): EnrollLead {
  return {
    id,
    tenant_id: "t1",
    status: "proposal_sent",
    response_status,
    contact_name: "דנה",
    company_name: "",
    phone: "0501234567",
    email: null,
    agency_id: null,
    sales_person_id: null,
  };
}

describe("triggerStage", () => {
  it("returns the pipeline stage the trigger filters on", () => {
    expect(
      triggerStage([
        {},
        {
          filter_status: "proposal_sent",
          filter_status_kind: "pipeline_stage",
        },
      ]),
    ).toBe("proposal_sent");
  });

  it("ignores response status filters", () => {
    expect(
      triggerStage([
        { filter_status: "no_answer", filter_status_kind: "response_status" },
      ]),
    ).toBeNull();
  });
});

describe("eligibleLeads", () => {
  it("drops leads with an excluded response status", () => {
    const leads = [lead("a", null), lead("b", "not_relevant"), lead("c", "x")];

    const ids = eligibleLeads(leads, ["not_relevant"]).map((l) => l.id);

    expect(ids).toEqual(["a", "c"]);
  });
});

describe("initialSelection", () => {
  it("leaves leads the flow already reached unticked", () => {
    const selected = initialSelection(
      [lead("a", null), lead("b", null)],
      new Set(["b"]),
    );

    expect([...selected]).toEqual(["a"]);
  });
});

describe("enrollmentPayload", () => {
  it("describes the lead entering its current stage", () => {
    const payload = enrollmentPayload(lead("a", null));

    expect(payload).toMatchObject({
      lead_id: "a",
      new_status: "proposal_sent",
      status_kind: "pipeline_stage",
      tenant_id: "t1",
      phone: "0501234567",
    });
  });
});

describe("runOutcome", () => {
  it("reads a run that went through", () => {
    expect(runOutcome({ results: [{ success: true }] })).toBe("ran");
  });

  it("reads a skipped or empty run as skipped", () => {
    expect(runOutcome({ results: [{ skipped: true }] })).toBe("skipped");
    expect(runOutcome({ results: [] })).toBe("skipped");
  });

  it("reads a failed step as failed", () => {
    expect(runOutcome({ results: [{ success: false }] })).toBe("failed");
  });
});
