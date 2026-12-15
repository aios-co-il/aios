import { assertEquals } from "jsr:@std/assert@1";
import { buildFlowGraph } from "./graph.ts";

Deno.test(
  "buildFlowGraph orders steps parent first and labels branches",
  () => {
    const graph = buildFlowGraph([
      { id: "if", parent_step_id: "trigger", condition_branch: null },
      { id: "yes", parent_step_id: "if", condition_branch: "true" },
      { id: "trigger", parent_step_id: null },
      { id: "orphan", parent_step_id: "missing" },
    ]);
    assertEquals(graph.topoOrder, ["trigger", "orphan", "if", "yes"]);
    assertEquals(graph.outEdges.if, [
      { targetId: "yes", sourceHandle: "true" },
    ]);
    assertEquals(graph.outEdges.trigger, [
      { targetId: "if", sourceHandle: null },
    ]);
    assertEquals(Object.keys(graph.stepMap).sort(), [
      "if",
      "orphan",
      "trigger",
      "yes",
    ]);
  },
);

Deno.test("buildFlowGraph of no steps is empty", () => {
  assertEquals(buildFlowGraph(null), {
    stepMap: {},
    outEdges: {},
    topoOrder: [],
  });
});
