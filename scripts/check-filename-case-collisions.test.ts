import { describe, expect, test } from "vitest";

import { findCaseCollisions } from "./check-filename-case-collisions.ts";

describe("check-filename-case-collisions", () => {
  test("flags paths that differ only in case", () => {
    expect(findCaseCollisions(["src/Foo.TS", "src/foo.ts"])).toEqual([
      ["src/Foo.TS", "src/foo.ts"],
    ]);
  });

  test("flags module files whose stems differ only in case", () => {
    expect(
      findCaseCollisions(["src/GoogleAdCard.tsx", "src/googleAdCard.ts"]),
    ).toEqual([["src/GoogleAdCard.tsx", "src/googleAdCard.ts"]]);
  });

  test("allows one stem with several extensions", () => {
    expect(
      findCaseCollisions(["src/Foo.ts", "src/Foo.tsx", "src/bar.ts"]),
    ).toEqual([]);
  });
});
