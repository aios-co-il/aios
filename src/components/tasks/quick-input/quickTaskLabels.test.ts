import { describe, expect, it } from "vitest";
import {
  executionLabelFor,
  filterByName,
  targetLabelFor,
} from "./quickTaskLabels";

describe("quickTaskLabels", () => {
  it("filters by name and keeps everything for a blank search", () => {
    const items = [{ n: "Dana" }, { n: "Avi" }];
    expect(filterByName(items, " ", (i) => i.n)).toBe(items);
    expect(filterByName(items, "DA", (i) => i.n)).toEqual([{ n: "Dana" }]);
    expect(filterByName(undefined, "a", (i: { n: string }) => i.n)).toEqual([]);
  });

  it("labels the dates, or names the empty field", () => {
    const day = new Date(2026, 11, 14);
    expect(executionLabelFor(day, "10:00")).toBe("14/12 10:00");
    expect(executionLabelFor(day, null)).toBe("14/12");
    expect(executionLabelFor(undefined, "10:00")).toBe("תאריך ביצוע");
    expect(targetLabelFor(undefined)).toBe("תאריך יעד");
  });
});
