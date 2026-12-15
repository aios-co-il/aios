import { assertEquals } from "jsr:@std/assert@1";
import { branchNode } from "./branch-nodes.ts";
import type { ControlNodeInput } from "./control-node.ts";

/** A control-node input for one step with these children. */
function input(
  step_type: string,
  stepConfig: Record<string, unknown>,
  stepData: Record<string, unknown>,
  handles: Array<string | null>,
  stepResults: Array<unknown> = [],
): ControlNodeInput {
  return {
    step: { id: "s", step_type },
    stepConfig,
    stepData,
    outEdges: {
      s: handles.map((sourceHandle, i) => ({
        targetId: `c${i}`,
        sourceHandle,
      })),
    },
    nodeOutputs: {},
    stepResults,
  };
}

Deno.test("condition cuts the branch that was not taken", () => {
  const config = {
    condition_field: "source",
    condition_operator: "equals",
    condition_value: "paid_ads",
  };
  const taken = branchNode(
    input("condition", config, { source: "FB" }, ["true", "false"]),
  );
  assertEquals(taken, {
    response: { condition_result: true },
    success: true,
    output: { source: "FB", condition_result: true },
    skipped: ["c1"],
  });
  const numeric = branchNode(
    input(
      "condition",
      {
        condition_field: "n",
        condition_operator: "greater_than",
        condition_value: "10",
      },
      { n: "5" },
      ["true", "false"],
    ),
  );
  assertEquals(numeric?.skipped, ["c0"]);
  const unknown = branchNode(
    input("condition", { condition_operator: "nope" }, {}, ["true"]),
  );
  assertEquals(unknown?.response, { condition_result: false });
});

Deno.test("switch follows the matching branch, else the last one", () => {
  const config = { switch_field: "city", switch_branches: ["TA", "Other"] };
  const handles = ["branch_TA", "branch_Other"];
  assertEquals(
    branchNode(input("switch", config, { city: "TA" }, handles))?.skipped,
    ["c1"],
  );
  const fallback = branchNode(input("switch", config, { city: "?" }, handles));
  assertEquals(fallback?.response, { matched_branch: "Other" });
  assertEquals(fallback?.skipped, ["c0"]);
});

Deno.test("error branch follows error only after a failed step", () => {
  const handles = ["success", "error"];
  const failed = branchNode(
    input("error_branch", {}, {}, handles, [{ success: false, error: "x" }]),
  );
  assertEquals(failed?.response, { had_error: true, prev_error: "x" });
  assertEquals(failed?.skipped, ["c0"]);
  const passed = branchNode(
    input("error_branch", {}, {}, handles, [{ success: true }]),
  );
  assertEquals(passed?.skipped, ["c1"]);
});

Deno.test("other steps are not branch nodes", () => {
  assertEquals(branchNode(input("merge", {}, {}, [])), null);
});
