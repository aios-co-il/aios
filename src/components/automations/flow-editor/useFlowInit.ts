import { useEffect, useRef } from "react";
import { blankTrigger } from "./newNodes";
import { savedStepsToFlow, type SavedStep } from "./savedFlow";
import type { FlowGraph } from "./useFlowGraph";

interface FlowInitInput {
  automationId: string | undefined;
  automation: { name: string; active: boolean | null } | null | undefined;
  steps: Array<SavedStep> | undefined;
  graph: FlowGraph;
  setAutomationName: (name: string) => void;
  setAutomationActive: (active: boolean) => void;
}

/**
 * Fills the editor from the database once per automation, so a refetch after
 * saving never overwrites the user's edits. Returns whether the steps are in.
 */
export function useFlowInit(input: FlowInitInput) {
  const { automationId, automation, steps, graph } = input;
  const { setNodeDataMap, setRfEdges, setSelectedNodeId } = graph;
  const { handleInsertBetween, syncRFNodes } = graph;
  const initializedRef = useRef(false);
  const initializedMetaRef = useRef(false);

  useEffect(() => {
    initializedRef.current = false;
    initializedMetaRef.current = false;
    setNodeDataMap({});
    setRfEdges([]);
    setSelectedNodeId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when the automation changes
  }, [automationId, setRfEdges]);

  useEffect(() => {
    if (automation && !initializedMetaRef.current) {
      input.setAutomationName(automation.name);
      input.setAutomationActive(automation.active ?? true);
      initializedMetaRef.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- name and state are read once per automation
  }, [automation]);

  useEffect(() => {
    if (!steps || initializedRef.current) {
      return;
    }
    if (steps.length > 0) {
      const { dataMap, edges } = savedStepsToFlow(steps, handleInsertBetween);
      setNodeDataMap(dataMap);
      setRfEdges(edges);
      syncRFNodes(dataMap);
      initializedRef.current = true;
    } else if (automation) {
      // New flow with no saved steps yet — empty trigger, user must choose manually.
      const triggerId = crypto.randomUUID();
      const dataMap = { [triggerId]: blankTrigger(triggerId, 400, 80, 0) };
      setNodeDataMap(dataMap);
      setRfEdges([]);
      syncRFNodes(dataMap);
      initializedRef.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- steps are read once per load
  }, [steps, automation, handleInsertBetween]);

  return initializedRef;
}
