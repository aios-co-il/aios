import { describe, expect, it } from "vitest";
import { trackedKeywordNames } from "./trackedKeywords";

describe("trackedKeywordNames", () => {
  it("takes the first report with tracked phrases and dedupes by case", () => {
    const names = trackedKeywordNames([
      { report_data: { tracked_keywords: [] } },
      {
        report_data: {
          tracked_keywords: [{ keyword: " Shoes " }, "shoes", "bags", null],
        },
      },
      { report_data: { tracked_keywords: ["later"] } },
    ]);
    expect(names).toEqual(["Shoes", "bags"]);
  });

  it("returns an empty list when no report tracks phrases", () => {
    expect(trackedKeywordNames([{ report_data: {} }, {}])).toEqual([]);
  });
});
