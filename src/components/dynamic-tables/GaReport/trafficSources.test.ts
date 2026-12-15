import { describe, expect, it } from "vitest";
import { aggregateTrafficSources, normalizeSourceName } from "./trafficSources";

describe("normalizeSourceName", () => {
  it("labels direct, untagged and unavailable sources in Hebrew", () => {
    expect(normalizeSourceName("(direct) / (none)")).toBe(
      "תנועה ישירה (Direct)",
    );
    expect(normalizeSourceName("null / null")).toBe("מקור לא ידוע");
    expect(normalizeSourceName("Data Not Available")).toBe("מידע לא זמין");
    expect(normalizeSourceName("google / organic")).toBe("google / organic");
  });
});

describe("aggregateTrafficSources", () => {
  it("sums rows per source, averages bounce rate, busiest first", () => {
    const sources = aggregateTrafficSources([
      {
        id: "1",
        data: { source: "bing", medium: "cpc", sessions: 2, bounce_rate: 40 },
      },
      {
        id: "2",
        data: { source_medium: "google / organic", sessions: "1,000" },
      },
      {
        id: "3",
        data: { source: "bing", medium: "cpc", sessions: 3, bounce_rate: 60 },
      },
    ]);
    expect(sources.map((s) => [s.name, s.sessions])).toEqual([
      ["google / organic", 1000],
      ["bing / cpc", 5],
    ]);
    expect(sources[1].bounceRate).toBe(50);
  });
});
