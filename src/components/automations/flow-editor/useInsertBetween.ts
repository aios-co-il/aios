import { useCallback } from "react";
import type { FlowNodeData } from "../FlowNode";
import { flowEdge } from "./flowEdges";
import { insertedStep } from "./newNodes";
import type { FlowGraph } from "./useFlowGraph";

/**
 * Inserts a step on the edge the user picked: the new step takes the edge's
 * source handle, the old target hangs under it, and the edge becomes two.
 */
export function useInsertBetween(graph: FlowGraph) {
  const { insertBetween, setInsertBetween, nodeDataMap, setNodeDataMap } =
    graph;
  const { rfEdges, setRfEdges, syncRFNodes, handleInsertBetween } = graph;
  const { setSelectedNodeId } = graph;

  return useCallback(
    (stepType: FlowNodeData["step_type"]) => {
      if (!insertBetween) {
        return;
      }
      const { sourceId, targetId } = insertBetween;
      const sourceNode = nodeDataMap[sourceId];
      const targetNode = nodeDataMap[targetId];
      if (!sourceNode || !targetNode) {
        setInsertBetween(null);
        return;
      }
      const newId = crypto.randomUUID();
      // Find the edge to get sourceHandle info
      const oldEdge = rfEdges.find(
        (e) => e.source === sourceId && e.target === targetId,
      );
      const sourceHandle = oldEdge?.sourceHandle || "output";
      const newDataMap = {
        ...nodeDataMap,
        [newId]: insertedStep(newId, stepType, sourceNode, targetNode),
        [targetId]: {
          ...targetNode,
          parent_step_id: newId,
          condition_branch: null,
        },
      };
      setNodeDataMap(newDataMap);
      syncRFNodes(newDataMap);
      // Replace old edge with two new edges
      setRfEdges((eds) => [
        ...eds.filter((e) => !(e.source === sourceId && e.target === targetId)),
        flowEdge(sourceId, newId, sourceHandle, handleInsertBetween),
        flowEdge(newId, targetId, "output", handleInsertBetween),
      ]);
      setSelectedNodeId(newId);
      setInsertBetween(null);
    },
    [
      insertBetween,
      nodeDataMap,
      rfEdges,
      syncRFNodes,
      setRfEdges,
      handleInsertBetween,
      setInsertBetween,
      setNodeDataMap,
      setSelectedNodeId,
    ],
  );
}
