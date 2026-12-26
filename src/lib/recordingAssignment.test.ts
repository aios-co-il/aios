import { describe, expect, test } from "vitest";
import {
  leadDisplayName,
  leadSearchFilter,
  recordingAssignmentUpdate,
} from "./recordingAssignment";

const clients = [{ id: "c1", agency_id: "a1" }];
const unassigned = {
  client_id: null,
  lead_id: null,
  agency_id: null,
  campaigner_ids: [],
  suggested_client_id: null,
  summary_scope: null,
};

describe("recordingAssignmentUpdate", () => {
  test("a lead replaces any earlier assignment", () => {
    expect(
      recordingAssignmentUpdate({ type: "lead", ids: ["l1"] }, clients),
    ).toEqual({ ...unassigned, lead_id: "l1", summary_scope: "lead" });
  });

  test("a client brings its agency", () => {
    expect(
      recordingAssignmentUpdate({ type: "client", ids: ["c1"] }, clients),
    ).toEqual({
      ...unassigned,
      client_id: "c1",
      agency_id: "a1",
      summary_scope: "client",
    });
  });

  test("team, agency and no assignment", () => {
    expect(
      recordingAssignmentUpdate({ type: "team", ids: ["p1", "p2"] }, clients),
    ).toEqual({
      ...unassigned,
      campaigner_ids: ["p1", "p2"],
      summary_scope: "campaigner",
    });
    expect(
      recordingAssignmentUpdate({ type: "agency", ids: ["a2"] }, clients),
    ).toEqual({ ...unassigned, agency_id: "a2", summary_scope: "agency" });
    expect(recordingAssignmentUpdate(null, clients)).toEqual(unassigned);
  });
});

test("leadDisplayName prefers the contact, then the company", () => {
  expect(leadDisplayName({ contact_name: "דנה", company_name: "אקמי" })).toBe(
    "דנה",
  );
  expect(leadDisplayName({ contact_name: " ", company_name: "אקמי" })).toBe(
    "אקמי",
  );
  expect(leadDisplayName(null)).toBe("ליד");
});

test("leadSearchFilter keeps quotes, commas and wildcards literal", () => {
  expect(leadSearchFilter(' עו"ד, 5% ')).toBe(
    String.raw`contact_name.ilike."%עו\"ד, 5\\%%",company_name.ilike."%עו\"ד, 5\\%%"`,
  );
});
