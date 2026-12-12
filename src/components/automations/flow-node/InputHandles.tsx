import { Handle, Position } from "@xyflow/react";
import { handleStyle, spreadLeft } from "./handleStyle";
import type { FlowNodeData } from "./types";

interface InputHandlesProps {
  node: FlowNodeData;
  color: string;
  mergeInputCount: number;
}

/** Incoming dots: none on a trigger, one per input on a merge, else one. */
export function InputHandles({
  node,
  color,
  mergeInputCount,
}: InputHandlesProps) {
  if (node.step_type === "merge") {
    return (
      <>
        {Array.from({ length: mergeInputCount }).map((_, i) => (
          <Handle
            key={i}
            type="target"
            position={Position.Top}
            id={`merge_in_${i}`}
            style={handleStyle(color, spreadLeft(i, mergeInputCount))}
          />
        ))}
      </>
    );
  }
  if (node.step_type === "trigger") {
    return null;
  }
  return (
    <Handle
      type="target"
      position={Position.Top}
      id="input"
      style={handleStyle(color)}
    />
  );
}
