import { useCallback } from "react";
import { addEdge, type Connection } from "@xyflow/react";
import type { FlowNodeData } from "../FlowNode";
import {
  appendSourceHandle,
  branchOfHandle,
  connectionEdge,
  flowEdge,
} from "./flowEdges";
import { appendedStep, blankTrigger, insertedStep } from "./newNodes";
import type { FlowGraph } from "./useFlowGraph";

type StepType = FlowNodeData["step_type"];

/** Edits on the graph: insert between, append, extra trigger, update, connect. */
export function useFlowEditing(graph: FlowGraph) {
  const { insertBetween, setInsertBetween, nodeDataMap, setNodeDataMap } =
    graph;
  const { rfEdges, setRfEdges, syncRFNodes, handleInsertBetween } = graph;
  const { setSelectedNodeId } = graph;

  const doInsertBetween = useCallback(
    (stepType: StepType) => {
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

  const addStep = useCallback(
    (stepType: StepType) => {
      const allNodes = Object.values(nodeDataMap);
      const lastNode = allNodes.sort((a, b) => b.sort_order - a.sort_order)[0];
      const newId = crypto.randomUUID();
      const newNode = appendedStep(newId, stepType, lastNode, allNodes.length);
      const newDataMap = { ...nodeDataMap, [newId]: newNode };
      setNodeDataMap(newDataMap);
      syncRFNodes(newDataMap);
      // Auto-connect to last node
      if (lastNode) {
        const handle = appendSourceHandle(lastNode);
        setRfEdges((eds) => [
          ...eds,
          flowEdge(lastNode.id, newId, handle, handleInsertBetween),
        ]);
      }
      setSelectedNodeId(newId);
    },
    [
      nodeDataMap,
      syncRFNodes,
      setRfEdges,
      handleInsertBetween,
      setNodeDataMap,
      setSelectedNodeId,
    ],
  );

  // Extra trigger: OR semantics, several entry points to the same flow.
  const addTrigger = useCallback(() => {
    const triggers = Object.values(nodeDataMap).filter(
      (n) => n.step_type === "trigger",
    );
    const rightmost = triggers.sort((a, b) => b.position_x - a.position_x)[0];
    const baseX = rightmost ? rightmost.position_x : 400;
    const baseY = rightmost ? rightmost.position_y : 80;
    const newId = crypto.randomUUID();
    const count = Object.values(nodeDataMap).length;
    const next = {
      ...nodeDataMap,
      [newId]: blankTrigger(newId, baseX + 260, baseY, count),
    };
    setNodeDataMap(next);
    syncRFNodes(next);
    setSelectedNodeId(newId);
  }, [nodeDataMap, syncRFNodes, setNodeDataMap, setSelectedNodeId]);

  const updateNode = useCallback(
    (nodeId: string, updates: Partial<FlowNodeData>) => {
      setNodeDataMap((prev) => {
        const updated = { ...prev, [nodeId]: { ...prev[nodeId], ...updates } };
        syncRFNodes(updated);
        return updated;
      });
    },
    [syncRFNodes, setNodeDataMap],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      const edge = connectionEdge(connection, handleInsertBetween);
      setRfEdges((eds) => addEdge(edge, eds));
      // Update parent_step_id in nodeDataMap
      if (connection.target) {
        const branch = branchOfHandle(connection.sourceHandle);
        setNodeDataMap((prev) => ({
          ...prev,
          [connection.target]: {
            ...prev[connection.target],
            parent_step_id: connection.source,
            condition_branch: branch,
          },
        }));
      }
    },
    [setRfEdges, handleInsertBetween, setNodeDataMap],
  );

  return { doInsertBetween, addStep, addTrigger, updateNode, onConnect };
}
