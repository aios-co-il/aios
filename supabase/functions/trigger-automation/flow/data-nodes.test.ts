import { assertEquals } from "jsr:@std/assert@1";
import type { ControlNodeInput } from "./control-node.ts";
import { dataNode } from "./data-nodes.ts";

/** A control-node input for one step with these children and outputs. */
function input(
  step_type: string,
  stepConfig: Record<string, unknown>,
  stepData: Record<string, unknown>,
  handles: Array<string> = [],
  nodeOutputs: Record<string, unknown> = {},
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
    nodeOutputs,
    stepResults: [],
  };
}

Deno.test("merge lays earlier node outputs over the step data", () => {
  const merged = dataNode(
    input("merge", {}, { a: 1, b: 1 }, [], { x: { b: 2 }, y: null }),
  );
  assertEquals(merged?.output, { a: 1, b: 2 });
  assertEquals(merged?.payloadPatch, { a: 1, b: 2 });
  assertEquals(merged?.response, { merged: true });
});

Deno.test("loop reads a comma list and cuts the body when empty", () => {
  const loop = dataNode(
    input("loop", { loop_field: "tags" }, { tags: "a, b,," }, ["loop_body"]),
  );
  assertEquals(loop?.payloadPatch, {
    loop_items: ["a", "b"],
    loop_current_item: "a",
  });
  assertEquals(loop?.skipped, []);
  const empty = dataNode(
    input("loop", { loop_field: "tags" }, {}, ["loop_body", "done"]),
  );
  assertEquals(empty?.response, { loop_items_count: 0 });
  assertEquals(empty?.skipped, ["c0"]);
});

Deno.test("code returns its object to the payload and the next step", () => {
  const code = dataNode(
    input("code", { code: "return { total: $input.n * 2 };" }, { n: 4 }),
  );
  assertEquals(code?.response, { total: 8 });
  assertEquals(code?.output, { n: 4, total: 8 });
  assertEquals(code?.previousOutput, { total: 8 });
  assertEquals(code?.success, true);
  const scalar = dataNode(input("code", { code: "return 3;" }, {}));
  assertEquals(scalar?.response, { output: 3 });
});

Deno.test("a throwing code step fails without touching the payload", () => {
  const code = dataNode(
    input("code", { code: "throw new Error('boom');" }, {}),
  );
  assertEquals(code, {
    response: { error: "boom" },
    success: false,
    output: { code_error: "boom" },
    skipped: [],
  });
});

Deno.test("other steps are not data nodes", () => {
  assertEquals(dataNode(input("condition", {}, {})), null);
});
