import { useState } from "react";
import { TestTube } from "lucide-react";

import { Button } from "@/components/ui/button";

import type { FlowNodeData } from "./FlowNode";
import { TestFlowWithLeadDialog } from "./TestFlowWithLeadDialog";
import { EnrollLeadsButton } from "./enroll-leads/EnrollLeadsButton";

type LeadRunButtonsProps = {
  automationId: string;
  automationName: string;
  nodes: Array<FlowNodeData>;
};

/** Flow editor actions that run the flow on leads: a test run, and enrolling real leads. */
export function LeadRunButtons({
  automationId,
  automationName,
  nodes,
}: LeadRunButtonsProps) {
  const [showTest, setShowTest] = useState(false);

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setShowTest(true)}>
        <TestTube className="h-4 w-4 ml-1" />
        בדוק עם ליד
      </Button>
      {automationId && (
        <EnrollLeadsButton
          automationId={automationId}
          triggerConfigs={nodes
            .filter((n) => n.step_type === "trigger")
            .map((n) => n.configuration)}
        />
      )}
      <TestFlowWithLeadDialog
        open={showTest}
        onOpenChange={setShowTest}
        automationId={automationId}
        automationName={automationName}
      />
    </>
  );
}
