import { describe, expect, it } from "vitest";
import { quickShareSelectionFromResources } from "./shareSelection";
import type { ShareableResource } from "./shareableTypes";

describe("quickShareSelectionFromResources", () => {
  it("includes client integrations, pages and tables but not automations", () => {
    const resources: Array<ShareableResource> = [
      {
        id: "i1",
        kind: "integration",
        label: "GA",
        clientRelated: true,
      },
      {
        id: "t1",
        kind: "crm_table",
        label: "Report",
        clientRelated: true,
      },
      {
        id: "a1",
        kind: "automation",
        label: "Flow",
        clientRelated: true,
      },
      {
        id: "i2",
        kind: "integration",
        label: "Other",
        clientRelated: false,
      },
    ];
    const sel = quickShareSelectionFromResources(resources);
    expect(sel.integration_ids).toEqual(["i1"]);
    expect(sel.crm_table_ids).toEqual(["t1"]);
    expect(sel.automation_ids).toEqual([]);
  });
});
