import { useCallback, useState } from "react";
import { useEdgesState, useNodesState } from "@xyflow/react";
import { useToast } from "@/hooks/use-toast";
import type { FlowNodeData } from "../FlowNode";
import type { FlowEditorEdge, FlowEditorNode } from "./types";

type DataMap = Record<string, FlowNodeData>;

/** True when `id` is the flow's only trigger, which must not be deleted. */
function isOnlyTrigger(map: DataMap, id: string) {
  if (map[id]?.step_type !== "trigger") {
    return false;
  }
  return (
    Object.values(map).filter((n) => n.step_type === "trigger").length <= 1
  );
}

/**
 * The editor's graph: step data (source of truth for saving), React Flow
 * nodes and edges, the selected step and the pending "insert between" pair.
 */
export function useFlowGraph() {
  const { toast } = useToast();
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [insertBetween, setInsertBetween] = useState<{
    sourceId: string;
    targetId: string;
  } | null>(null);
  const [nodeDataMap, setNodeDataMap] = useState<DataMap>({});
  const [rfNodes, setRfNodes, onNodesChange] = useNodesState<FlowEditorNode>(
    [],
  );
  const [rfEdges, setRfEdges, onEdgesChange] = useEdgesState<FlowEditorEdge>(
    [],
  );

  const handleDeleteNode = useCallback(
    (id: string) => {
      let blocked = false;
      setNodeDataMap((prev) => {
        if (isOnlyTrigger(prev, id)) {
          blocked = true;
          toast({
            title: "לא ניתן למחוק את הטריגר היחיד",
            description: "אוטומציה חייבת לפחות טריגר אחד",
            variant: "destructive",
          });
          return prev;
        }
        const next = { ...prev };
        delete next[id];
        return next;
      });
      if (blocked) {
        return;
      }
      setRfNodes((nds) => nds.filter((n) => n.id !== id));
      setRfEdges((eds) =>
        eds.filter((e) => e.source !== id && e.target !== id),
      );
      setSelectedNodeId((cur) => (cur === id ? null : cur));
    },
    [setRfNodes, setRfEdges, toast],
  );

  const handleDisconnectNode = useCallback(
    (id: string) => {
      // Remove the edge coming into this node and clear parent_step_id
      setRfEdges((eds) => eds.filter((e) => e.target !== id));
      setNodeDataMap((prev) => ({
        ...prev,
        [id]: { ...prev[id], parent_step_id: null, condition_branch: null },
      }));
    },
    [setRfEdges],
  );

  const handleInsertBetween = useCallback(
    (sourceId: string, targetId: string) => {
      setInsertBetween({ sourceId, targetId });
    },
    [],
  );

  const handleSelectNode = useCallback((id: string) => {
    setSelectedNodeId(id);
  }, []);

  const syncRFNodes = useCallback(
    (dataMap: DataMap) => {
      setRfNodes((prev) =>
        Object.values(dataMap).map((nd): FlowEditorNode => {
          const existing = prev.find((n) => n.id === nd.id);
          return {
            ...(existing || {}),
            id: nd.id,
            type: "flowNode",
            position: existing?.position ?? {
              x: nd.position_x,
              y: nd.position_y,
            },
            data: {
              nodeData: nd,
              onDelete: handleDeleteNode,
              onSelect: handleSelectNode,
              onDisconnect: handleDisconnectNode,
            },
            draggable: true,
          };
        }),
      );
    },
    [setRfNodes, handleDeleteNode, handleSelectNode, handleDisconnectNode],
  );

  return {
    selectedNodeId,
    setSelectedNodeId,
    insertBetween,
    setInsertBetween,
    nodeDataMap,
    setNodeDataMap,
    rfNodes,
    onNodesChange,
    rfEdges,
    setRfEdges,
    onEdgesChange,
    handleInsertBetween,
    syncRFNodes,
  };
}

export type FlowGraph = ReturnType<typeof useFlowGraph>;
