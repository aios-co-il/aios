import type { FlowNodeData } from "../FlowNode";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeGraph, rng } from "./flowEditingWorld.test-fixture";
import { useFlowEditing } from "./useFlowEditing";

/** Exercise the updater the editor uses rather than calling the mapper alone. */
function edit(
  updates: Parameters<ReturnType<typeof useFlowEditing>["updateNode"]>[1],
) {
  const graph = fakeGraph(rng(8), []);
  const original = {
    id: "n0",
    step_type: "action" as const,
    action_type: "email",
    configuration: { subject_template: "old" },
    switch_branches: ["old"],
    stored_configuration: { subject_template: "old" },
    configuration_patch: { subject_template: "old" },
    position_x: 0,
    position_y: 0,
    sort_order: 0,
  };
  graph.nodeDataMap.n0 = original;
  let saved: FlowNodeData = original;
  graph.setNodeDataMap = (updater) => {
    const next =
      typeof updater === "function" ? updater({ n0: original }) : updater;
    saved = next.n0;
  };
  const { result } = renderHook(() => useFlowEditing(graph));

  act(() => result.current.updateNode("n0", updates));
  return saved;
}

describe("useFlowEditing configuration changes", () => {
  it("clears the previous kind's settings and switch handles", () => {
    const node = edit({ step_type: "agent" });

    expect(node.configuration).toEqual({});
    expect(node.switch_branches).toBeUndefined();
    expect(node).toMatchObject({
      stored_configuration: undefined,
      configuration_patch: undefined,
    });
  });

  it("keeps explicitly supplied defaults when changing kind", () => {
    expect(
      edit({ step_type: "merge", configuration: { input_count: 2 } })
        .configuration,
    ).toEqual({ input_count: 2 });
  });

  it("keeps settings on ordinary label edits", () => {
    expect(edit({ label: "new" }).configuration).toEqual({
      subject_template: "old",
    });
  });
  it("clears settings when the action type is explicitly removed", () => {
    expect(edit({ action_type: undefined }).configuration).toEqual({});
  });
});
