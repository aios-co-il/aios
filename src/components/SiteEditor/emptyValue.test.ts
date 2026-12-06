import { describe, expect, it } from "vitest";
import {
  group,
  list,
  numberIn,
  optional,
  text,
  toggle,
  variants,
} from "@functions/_shared/site/build.ts";
import { emptyValue } from "./emptyValue";

describe("emptyValue", () => {
  it("gives each required field of a group its starting value and leaves optional ones out", () => {
    const field = group("g", {
      title: text("t"),
      on: toggle("o"),
      size: numberIn("s", { min: 2, max: 5, step: 1 }),
      note: optional(text("n")),
    });

    expect(emptyValue(field)).toEqual({ title: "", on: false, size: 2 });
  });

  it("fills a list to its minimum, and picks the first variant with its tag", () => {
    expect(emptyValue(list("l", text("t"), { min: 2 }))).toEqual(["", ""]);
    expect(
      emptyValue(variants("v", "type", { a: group("a", { x: text("x") }) })),
    ).toEqual({ type: "a", x: "" });
  });
});
