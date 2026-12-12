import { MarkerType, type Connection } from "@xyflow/react";
import type { FlowNodeData } from "../FlowNode";
import type { FlowEditorEdge, OnInsert } from "./types";

function edgeLook() {
  return {
    animated: false,
    style: { stroke: "hsl(var(--border))", strokeWidth: 2 },
    markerEnd: { type: MarkerType.ArrowClosed },
  };
}

/** An insertable edge from one step's handle into another step's input. */
export function flowEdge(
  sourceId: string,
  targetId: string,
  sourceHandle: string,
  onInsert: OnInsert,
): FlowEditorEdge {
  return {
    id: `e-${sourceId}-${targetId}`,
    source: sourceId,
    target: targetId,
    sourceHandle,
    targetHandle: "input",
    type: "insertable",
    data: { onInsert },
    ...edgeLook(),
  };
}

/** The edge for a connection the user drew on the canvas. */
export function connectionEdge(
  connection: Connection,
  onInsert: OnInsert,
): FlowEditorEdge {
  return {
    ...connection,
    id: `e-${connection.source}-${connection.target}-${Date.now()}`,
    type: "insertable",
    data: { onInsert },
    ...edgeLook(),
  };
}

/** The parent handle a saved step hangs from, by the parent's kind and branch. */
export function savedSourceHandle(
  parent: FlowNodeData,
  branch: string | null | undefined,
): string {
  switch (parent.step_type) {
    case "condition":
      return branch === "true" ? "true" : "false";
    case "switch":
      return branch ? `branch_${branch}` : "output";
    case "loop":
      return branch === "done" ? "loop_done" : "loop_body";
    case "error_branch":
      return branch === "error" ? "error" : "success";
    default:
      return "output";
  }
}

/** The handle a new step is attached to when appended after `last`. */
export function appendSourceHandle(last: FlowNodeData): string {
  return last.step_type === "condition"
    ? "true"
    : last.step_type === "loop"
      ? "loop_body"
      : last.step_type === "error_branch"
        ? "success"
        : "output";
}

/** The branch a drawn connection stores on its target step. */
export function branchOfHandle(handle: string | null | undefined) {
  return handle === "true" || handle === "false"
    ? handle
    : handle?.startsWith("branch_")
      ? handle.replace("branch_", "")
      : handle === "loop_done"
        ? "done"
        : handle === "error"
          ? "error"
          : null;
}
