import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  type Connection,
  type OnEdgesChange,
  type OnNodesChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { FlowNodeRF, type FlowNodeData } from "../FlowNode";
import { InsertableEdge } from "../InsertableEdge";
import type { FlowEditorEdge, FlowEditorNode } from "./types";

const nodeTypes = { flowNode: FlowNodeRF };
const edgeTypes = { insertable: InsertableEdge };

const MINIMAP_COLORS: Record<string, string> = {
  trigger: "#f59e0b",
  action: "#3b82f6",
  condition: "#a855f7",
  switch: "#6366f1",
  delay: "#10b981",
  agent: "#f97316",
  merge: "#14b8a6",
  loop: "#06b6d4",
  code: "#64748b",
  error_branch: "#ef4444",
  whatsapp_session: "#16a34a",
};

function minimapColor(n: { data?: unknown }) {
  const nd = (n.data as { nodeData?: FlowNodeData } | undefined)?.nodeData;
  if (!nd) {
    return "#888";
  }
  return MINIMAP_COLORS[nd.step_type] || "#888";
}

interface FlowCanvasProps {
  nodes: Array<FlowEditorNode>;
  edges: Array<FlowEditorEdge>;
  onNodesChange: OnNodesChange<FlowEditorNode>;
  onEdgesChange: OnEdgesChange<FlowEditorEdge>;
  onConnect: (connection: Connection) => void;
  onSelect: (id: string | null) => void;
}

/** The React Flow canvas with its background, controls and minimap. */
export function FlowCanvas(props: FlowCanvasProps) {
  return (
    <div className="flex-1 relative">
      <ReactFlow
        nodes={props.nodes}
        edges={props.edges}
        onNodesChange={props.onNodesChange}
        onEdgesChange={props.onEdgesChange}
        onConnect={props.onConnect}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        deleteKeyCode="Delete"
        onNodeClick={(_, node) => props.onSelect(node.id)}
        onPaneClick={() => props.onSelect(null)}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} />
        <Controls />
        <MiniMap nodeColor={minimapColor} />
      </ReactFlow>
    </div>
  );
}
