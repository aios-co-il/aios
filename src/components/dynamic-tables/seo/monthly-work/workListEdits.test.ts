import { describe, expect, it } from "vitest";
import { removeById, replaceAt, toExternalUrl } from "./workListEdits";

describe("workListEdits", () => {
  it("replaces and removes rows without mutating the list", () => {
    const items = [{ id: "a" }, { id: "b" }];
    expect(replaceAt(items, 1, { id: "c" })).toEqual([
      { id: "a" },
      { id: "c" },
    ]);
    expect(removeById(items, "a")).toEqual([{ id: "b" }]);
    expect(items).toHaveLength(2);
  });

  it("accepts only http(s) URLs", () => {
    expect(toExternalUrl(" https://a.com/x ")).toBe("https://a.com/x");
    expect(toExternalUrl("ftp://a.com")).toBeNull();
    expect(toExternalUrl("nope")).toBeNull();
  });
});
