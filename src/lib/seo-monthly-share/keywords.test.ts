import { describe, expect, it } from "vitest";
import { getNum, normalizeKeywordRow } from "./keywords";

describe("SEO share metrics", () => {
  it("preserves finite decimals and numeric strings without accepting partial numbers", () => {
    expect(getNum({ metric: " 1.75 " }, "metric")).toBe(1.75);
    expect(getNum({ metric: "1e2" }, "metric")).toBe(100);
    expect(getNum({ metric: "12px", fallback: 0 }, "metric", "fallback")).toBe(
      0,
    );
    expect(getNum({ metric: " " }, "metric")).toBeUndefined();
    expect(getNum({ metric: Infinity }, "metric")).toBeUndefined();
  });

  it("keeps legacy text coercions and nullish metric precedence", () => {
    expect(
      normalizeKeywordRow({
        keyword: 42,
        position: "bad",
        best_position: 3,
        volume: null,
        search_volume: 12,
        position_prev_month: Infinity,
        url: "",
        best_position_url: " https://example.com ",
      }),
    ).toEqual({
      keyword: "42",
      position: null,
      volume: 12,
      prevPosition: null,
      url: "https://example.com",
    });
    expect(normalizeKeywordRow(null)).toBeNull();
    expect(normalizeKeywordRow([])).toBeNull();
    expect(normalizeKeywordRow({ keyword: " " })).toBeNull();
  });
});
