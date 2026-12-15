import { Handle, Position } from "@xyflow/react";
import { handleStyle, spreadLeft } from "./handleStyle";
import type { FlowNodeData } from "./types";

interface Outlet {
  id: string;
  color: string;
  label: string;
  labelLeft: string;
  labelColor: string;
}

const PAIRS: Record<string, [Outlet, Outlet]> = {
  condition: [
    {
      id: "true",
      color: "#22c55e",
      label: "כן",
      labelLeft: "left-[18%]",
      labelColor: "text-green-600",
    },
    {
      id: "false",
      color: "#ef4444",
      label: "לא",
      labelLeft: "left-[62%]",
      labelColor: "text-red-500",
    },
  ],
  loop: [
    {
      id: "loop_body",
      color: "#06b6d4",
      label: "איטרציה",
      labelLeft: "left-[14%]",
      labelColor: "text-cyan-600",
    },
    {
      id: "loop_done",
      color: "#10b981",
      label: "סיום",
      labelLeft: "left-[60%]",
      labelColor: "text-emerald-600",
    },
  ],
  error_branch: [
    {
      id: "success",
      color: "#22c55e",
      label: "הצלחה",
      labelLeft: "left-[14%]",
      labelColor: "text-green-600",
    },
    {
      id: "error",
      color: "#ef4444",
      label: "שגיאה",
      labelLeft: "left-[60%]",
      labelColor: "text-red-500",
    },
  ],
};

function OutletPair({ pair }: { pair: [Outlet, Outlet] }) {
  return (
    <>
      {pair.map((outlet, i) => (
        <Handle
          key={outlet.id}
          type="source"
          position={Position.Bottom}
          id={outlet.id}
          style={handleStyle(outlet.color, i === 0 ? "30%" : "70%")}
        />
      ))}
      {pair.map((outlet) => (
        <div
          key={outlet.id}
          className={`absolute -bottom-5 ${outlet.labelLeft} text-[10px] ${outlet.labelColor} font-bold pointer-events-none`}
        >
          {outlet.label}
        </div>
      ))}
    </>
  );
}

interface OutputHandlesProps {
  node: FlowNodeData;
  color: string;
  switchBranches: Array<string>;
}

/** Outgoing dots: a labelled pair, one per switch branch, or one output. */
export function OutputHandles({
  node,
  color,
  switchBranches,
}: OutputHandlesProps) {
  const pair = PAIRS[node.step_type];
  if (pair) {
    return <OutletPair pair={pair} />;
  }
  if (node.step_type === "switch") {
    return (
      <>
        {switchBranches.map((branch, i) => (
          <Handle
            key={branch}
            type="source"
            position={Position.Bottom}
            id={`branch_${branch}`}
            style={handleStyle(color, spreadLeft(i, switchBranches.length))}
          />
        ))}
      </>
    );
  }
  return (
    <Handle
      type="source"
      position={Position.Bottom}
      id="output"
      style={handleStyle(color)}
    />
  );
}
