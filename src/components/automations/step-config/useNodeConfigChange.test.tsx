import { act, renderHook } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import type { FlowNodeData } from "../FlowNode";
import { useNodeConfigChange } from "./useNodeConfigChange";

function makeNode(id: string, configuration: Record<string, unknown>) {
  return {
    id,
    step_type: "action",
    action_type: "manychat_whatsapp",
    configuration,
    position_x: 0,
    position_y: 0,
    sort_order: 0,
  } as FlowNodeData;
}

/** Holds nodes the way FlowEditor does: an update replaces the node's fields. */
function useEditor(initial: Record<string, FlowNodeData>, openId: string) {
  const [nodes, setNodes] = useState(initial);
  const [selected, setSelected] = useState(openId);
  const handlers = useNodeConfigChange(nodes[selected] ?? null, (id, updates) =>
    setNodes((prev) => ({ ...prev, [id]: { ...prev[id], ...updates } })),
  );
  function resetConfig(id: string) {
    setNodes((prev) => ({ ...prev, [id]: { ...prev[id], configuration: {} } }));
  }
  return { nodes, setSelected, resetConfig, ...handlers };
}

describe("useNodeConfigChange", () => {
  it("keeps every change made in one event", () => {
    const { result } = renderHook(() =>
      useEditor({ a: makeNode("a", { keep: 1 }) }, "a"),
    );
    act(() => {
      result.current.handleConfigChange("custom_fields", [{ field_id: 1 }]);
      result.current.handleConfigChange("manychat_tag_id", "93553458");
      result.current.handleBulkConfigChange({ phone_mode: "field" });
      result.current.handleConfigChange("phone_field", "client_phone");
    });
    expect(result.current.nodes.a.configuration).toEqual({
      keep: 1,
      custom_fields: [{ field_id: 1 }],
      manychat_tag_id: "93553458",
      phone_mode: "field",
      phone_field: "client_phone",
    });
  });

  it("starts from the current configuration on the next event", () => {
    const { result } = renderHook(() =>
      useEditor({ a: makeNode("a", {}) }, "a"),
    );
    act(() => result.current.handleConfigChange("x", 1));
    act(() => result.current.handleConfigChange("y", 2));
    act(() => result.current.handleConfigChange("x", undefined));
    expect(result.current.nodes.a.configuration).toEqual({
      x: undefined,
      y: 2,
    });
  });

  it("never carries one step's settings into another step", () => {
    const { result } = renderHook(() =>
      useEditor({ a: makeNode("a", {}), b: makeNode("b", { own: true }) }, "a"),
    );
    act(() => result.current.handleConfigChange("from_a", 1));
    act(() => result.current.setSelected("b"));
    act(() => result.current.handleConfigChange("from_b", 2));
    expect(result.current.nodes.b.configuration).toEqual({
      own: true,
      from_b: 2,
    });
    expect(result.current.nodes.a.configuration).toEqual({ from_a: 1 });
  });

  it("follows a configuration replaced elsewhere, like a new action type", () => {
    const { result } = renderHook(() =>
      useEditor({ a: makeNode("a", { old: 1 }) }, "a"),
    );
    act(() => result.current.handleConfigChange("x", 1));
    act(() => result.current.resetConfig("a"));
    act(() => result.current.handleConfigChange("y", 2));
    expect(result.current.nodes.a.configuration).toEqual({ y: 2 });
  });
});
