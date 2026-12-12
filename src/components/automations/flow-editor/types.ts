import type { Edge, Node } from "@xyflow/react";
import type { RFNodeData } from "../FlowNode";
import type { InsertableEdgeData } from "../InsertableEdge";

export type FlowEditorNode = Node<RFNodeData>;
export type FlowEditorEdge = Edge<InsertableEdgeData>;
export type OnInsert = (sourceId: string, targetId: string) => void;

export interface FlowEditorProps {
  /** Overrides the `:automationId` route param (used when embedded outside the route). */
  automationId?: string;
  /** When provided, back/close actions call this instead of navigating to /automations. */
  onClose?: () => void;
  /** Extra classes for the root container. */
  className?: string;
}
