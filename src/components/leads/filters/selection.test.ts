import { describe, expect, test } from "vitest";
import { matchSearch, summarizeSelection, toggleId } from "./selection";

const names: Record<string, string> = { a: "אבי", b: "בני", c: "Carl" };
function lookup(id: string) {
  return names[id];
}

describe("toggleId", () => {
  test("adds a missing id at the end and removes a present one", () => {
    expect(toggleId(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleId(["a", "b"], "a")).toEqual(["b"]);
  });
});

describe("summarizeSelection", () => {
  test("shows the empty label when nothing is selected", () => {
    expect(summarizeSelection({ ids: [], emptyLabel: "הכל", lookup })).toBe(
      "הכל",
    );
  });

  test("lists the none option first, then up to two labels and +N", () => {
    expect(
      summarizeSelection({
        ids: ["a", "none", "b", "c"],
        emptyLabel: "הכל",
        noneLabel: "ללא",
        prefix: "הסתר: ",
        lookup,
      }),
    ).toBe("הסתר: ללא, אבי +2");
  });

  test("skips unknown ids, and none when the filter has no none option", () => {
    expect(
      summarizeSelection({ ids: ["none", "x", "c"], emptyLabel: "", lookup }),
    ).toBe("Carl");
  });
});

describe("matchSearch", () => {
  test("matches labels case-insensitively and ignores a blank search", () => {
    const options = ["Carl", "carmen", "Dana"];
    expect(matchSearch(options, "CAR", (o) => o)).toEqual(["Carl", "carmen"]);
    expect(matchSearch(options, "  ", (o) => o)).toBe(options);
  });
});
