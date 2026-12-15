import { describe, expect, it } from "vitest";
import { panelTitle, parentPath } from "./panelPath";

describe("Carmen panel paths", () => {
  it("goes back one level", () => {
    expect(parentPath("")).toBeNull();
    expect(parentPath("tasks:recurring")).toBe("");
    expect(parentPath("task/goals/g1")).toBe("tasks");
    expect(parentPath("new")).toBe("tasks");
    expect(parentPath("new/goal")).toBe("new");
    expect(parentPath("settings/whatsapp")).toBe("");
    expect(parentPath("settings/whatsapp/manus_wa")).toBe("settings/whatsapp");
  });

  it("titles each kind of page", () => {
    expect(panelTitle("")).toBe("כרמן");
    expect(panelTitle("tasks")).toBe("משימות כרמן");
    expect(panelTitle("task/heartbeat")).toBe("דופק ובדיקות דופק");
    expect(panelTitle("task/goals/g1")).toBe("עריכת משימה");
    expect(panelTitle("new")).toBe("מה ליצור?");
    expect(panelTitle("new/dev")).toBe("משימה חדשה");
    expect(panelTitle("settings/phones")).toBe("מספרי טלפון מאושרים");
    expect(panelTitle("settings/unknown")).toBe("כרמן");
  });
});
