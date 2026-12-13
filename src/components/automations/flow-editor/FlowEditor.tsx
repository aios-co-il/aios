import { useState } from "react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { cn } from "@/lib/utils";
import { StepConfigPanel } from "../StepConfigPanel";
import { FlowCanvas } from "./FlowCanvas";
import { FlowDialogs } from "./FlowDialogs";
import { FlowLoadProblem } from "./FlowLoadProblem";
import { FlowSpinner, MirrorBanner } from "./FlowStatus";
import { FlowTopBar } from "./FlowTopBar";
import type { FlowEditorProps } from "./types";
import { useEditorFrame } from "./useEditorFrame";
import { useFlowEditing } from "./useFlowEditing";
import { useFlowGraph } from "./useFlowGraph";
import { useFlowInit } from "./useFlowInit";
import { useFlowMutations } from "./useFlowMutations";
import { useAutomationRow, useSavedSteps } from "./useFlowQueries";

/** The visual flow builder of one automation, on its route or embedded in a dialog. */
export default function FlowEditor({
  automationId: automationIdProp,
  onClose,
  className,
}: FlowEditorProps = {}) {
  const frame = useEditorFrame({ automationId: automationIdProp, onClose });
  const { automationId, heightClass, handleBack, backLabel } = frame;
  const { tenantId } = useCurrentTenant();
  const [automationName, setAutomationName] = useState("אוטומציה חדשה");
  const [automationActive, setAutomationActive] = useState(true);
  const [showManualTrigger, setShowManualTrigger] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const graph = useFlowGraph();
  const automationQuery = useAutomationRow(automationId, tenantId);
  const automation = automationQuery.data;
  // Read-only when viewing a shared mirror (automation belongs to a different tenant)
  const isReadOnlyMirror =
    !!automation && !!tenantId && automation.tenant_id !== tenantId;
  const stepsQuery = useSavedSteps(automationId, tenantId);
  const initializedRef = useFlowInit({
    automationId,
    automation,
    steps: stepsQuery.data,
    graph,
    setAutomationName,
    setAutomationActive,
  });
  const editing = useFlowEditing(graph);
  const allNodes = Object.values(graph.nodeDataMap);
  const { saveMutation, toggleActiveMutation } = useFlowMutations({
    automationId,
    tenantId,
    isReadOnlyMirror,
    automationActive,
    setAutomationActive,
    flow: () => ({
      name: automationName,
      active: automationActive,
      nodes: Object.values(graph.nodeDataMap),
      rfNodes: graph.rfNodes,
    }),
    onSaved: () => {
      initializedRef.current = false;
    },
  });
  const { selectedNodeId, setSelectedNodeId, insertBetween } = graph;
  const selectedNode = selectedNodeId
    ? graph.nodeDataMap[selectedNodeId]
    : null;
  const flowLoading =
    automationQuery.isLoading ||
    stepsQuery.isLoading ||
    (!initializedRef.current && !!automation);

  if (!tenantId) {
    return <FlowSpinner heightClass={heightClass} className={className} />;
  }
  const box = { heightClass, className, backLabel, onBack: handleBack };
  if (automationQuery.isError || stepsQuery.isError) {
    const message =
      (automationQuery.error as Error)?.message ||
      (stepsQuery.error as Error)?.message ||
      "שגיאה בטעינת האוטומציה";
    return <FlowLoadProblem {...box} message={message} />;
  }
  if (automationQuery.isFetched && !automationQuery.isLoading && !automation) {
    return <FlowLoadProblem {...box} />;
  }
  if (flowLoading) {
    return <FlowSpinner heightClass={heightClass} className={className} />;
  }

  return (
    <div className={cn("flex flex-col", heightClass, className)} dir="rtl">
      {isReadOnlyMirror && <MirrorBanner />}
      <FlowTopBar
        closes={!!onClose}
        onBack={handleBack}
        readOnly={isReadOnlyMirror}
        automationId={automationId || ""}
        name={automationName}
        onNameChange={setAutomationName}
        active={automationActive}
        onToggleActive={(v) => toggleActiveMutation.mutate(v)}
        onAddTrigger={editing.addTrigger}
        onAddStep={editing.addStep}
        inserting={!!insertBetween}
        onInsert={editing.doInsertBetween}
        onCancelInsert={() => graph.setInsertBetween(null)}
        hasManualTrigger={allNodes.some(
          (n) =>
            n.step_type === "trigger" && n.action_type === "manual_command",
        )}
        onManualTrigger={() => setShowManualTrigger(true)}
        onHistory={() => setShowHistory(true)}
        saving={saveMutation.isPending}
        onSave={() => saveMutation.mutate()}
      />
      <FlowCanvas
        nodes={graph.rfNodes}
        edges={graph.rfEdges}
        onNodesChange={graph.onNodesChange}
        onEdgesChange={graph.onEdgesChange}
        onConnect={editing.onConnect}
        onSelect={setSelectedNodeId}
      />
      <StepConfigPanel
        node={selectedNode}
        open={!!selectedNodeId}
        onClose={() => setSelectedNodeId(null)}
        onUpdate={editing.updateNode}
        allNodes={allNodes}
        automationId={automationId}
        automationName={automationName}
      />
      <FlowDialogs
        automationId={automationId || ""}
        automationName={automationName}
        showManualTrigger={showManualTrigger}
        onManualTriggerChange={setShowManualTrigger}
        showHistory={showHistory}
        onHistoryClose={() => setShowHistory(false)}
      />
    </div>
  );
}
