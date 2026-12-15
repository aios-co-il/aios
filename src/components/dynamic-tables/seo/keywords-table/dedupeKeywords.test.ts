import { describe, expect, it } from "vitest";
import { dedupeByKeyword } from "./dedupeKeywords";

describe("dedupeByKeyword", () => {
  it("keeps the best-ranked variant and fills its empty fields", () => {
    const rows = dedupeByKeyword([
      { keyword: "Trek ", position: 9, url: "", volume: 10 },
      { keyword: "trek", position: 3, traffic: 5 },
      { keyword: "TREK", position: null, url: "https://ex.com/t", volume: 99 },
    ]);
    expect(rows).toEqual([
      {
        keyword: "trek",
        position: 3,
        traffic: 5,
        volume: 10,
        url: "https://ex.com/t",
      },
    ]);
  });

  it("breaks rank ties by traffic, then volume, and drops blank phrases", () => {
    const rows = dedupeByKeyword([
      { keyword: "a", position: 2, traffic: 1, volume: 50 },
      { keyword: "a", position: 2, traffic: 1, volume: 70 },
      { keyword: "  " },
      { keyword: "b", traffic: 4 },
    ]);
    expect(rows.map((r) => [r.keyword, r.volume ?? null])).toEqual([
      ["a", 70],
      ["b", null],
    ]);
  });
});
