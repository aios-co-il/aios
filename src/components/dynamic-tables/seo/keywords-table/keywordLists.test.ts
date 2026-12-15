import { describe, expect, it } from "vitest";
import { countKeywordLangs, matchesLang } from "./keywordLang";
import {
  buildLocalExtraTracked,
  mergeKeywordLists,
  rowsWithChange,
} from "./keywordLists";

describe("keyword lists", () => {
  it("adds phrases marked relevant that the tracked list lacks", () => {
    const extras = buildLocalExtraTracked(
      ["Trek", "tour", "new phrase", " "],
      [{ keyword: "tour" }],
      [{ keyword: "trek", position: 4 }],
    );
    expect(extras).toEqual([
      { keyword: "trek", position: 4, _local_tracked: true },
      { keyword: "new phrase", _local_tracked: true },
    ]);
  });

  it("merges tracked, organic and GSC-only rows once each", () => {
    const merged = mergeKeywordLists(
      [{ keyword: "a", position: 1 }],
      [{ keyword: "A", position: 5 }, { keyword: "b" }],
      [{ keyword: "b", _source: "gsc" }, { keyword: "c" }],
    );
    expect(merged.map((r) => r.keyword)).toEqual(["a", "b", "c"]);
  });

  it("lists rows with a change sorted by rank", () => {
    const rows = rowsWithChange(
      [
        { keyword: "x", position: 7, position_yearly: 9 },
        { keyword: "y", position: 2, position_yearly: 1 },
        { keyword: "z", position: 1 },
      ],
      "position_yearly",
    );
    expect(rows.map((r) => r.keyword)).toEqual(["y", "x"]);
  });

  it("filters and counts by language", () => {
    expect(matchesLang("טרק trek", "en")).toBe(false);
    expect(matchesLang("trek", "en")).toBe(true);
    expect(matchesLang("2025", "he")).toBe(false);
    expect(
      countKeywordLangs([
        { keyword: "טרק" },
        { keyword: "trek" },
        { keyword: "2025" },
      ]),
    ).toEqual({ he: 1, en: 1, all: 3 });
  });
});
