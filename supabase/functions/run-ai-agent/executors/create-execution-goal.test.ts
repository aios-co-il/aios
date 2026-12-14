import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { successCriterionArgs } from "./create-execution-goal.ts";

Deno.test("success criteria keep valid entries with their extra fields", () => {
  assertEquals<unknown>(
    successCriterionArgs([
      { description: "done", required: true, verification_config: { a: 1 } },
      { description: 3 },
      { key: "k" },
      "text",
    ]),
    [{ description: "done", required: true, verification_config: { a: 1 } }],
  );
  assertStrictEquals(successCriterionArgs(undefined), undefined);
  assertStrictEquals(successCriterionArgs({ description: "x" }), undefined);
});
