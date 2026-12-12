import { describe, expect, test } from "vitest";
import { filterListLeads } from "./filterListLeads";

const leads = [
  { id: "1", contact_name: "דנה לוי", phone: "050-1234567" },
  { id: "2", contact_name: null, company_name: "Acme Ltd", email: null },
  { id: "3", campaign_name: "Summer", email: "Avi@Example.com" },
];

describe("filterListLeads", () => {
  test("returns the list itself for a blank search", () => {
    expect(filterListLeads(leads, "  ")).toBe(leads);
  });

  test("matches name, company, campaign and email case-insensitively", () => {
    expect(filterListLeads(leads, "דנה").map((l) => l.id)).toEqual(["1"]);
    expect(filterListLeads(leads, "acme").map((l) => l.id)).toEqual(["2"]);
    expect(filterListLeads(leads, "SUMMER").map((l) => l.id)).toEqual(["3"]);
    expect(filterListLeads(leads, "avi@").map((l) => l.id)).toEqual(["3"]);
  });

  test("matches phones by their digits", () => {
    expect(filterListLeads(leads, "0501234567").map((l) => l.id)).toEqual([
      "1",
    ]);
  });
});
