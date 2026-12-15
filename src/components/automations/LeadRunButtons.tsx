import { useState } from "react";
import { TestTube } from "lucide-react";

import { Button } from "@/components/ui/button";

import { TestFlowWithLeadDialog } from "./test-flow/TestFlowWithLeadDialog";
import { EnrollLeadsButton } from "./enroll-leads/EnrollLeadsButton";

type LeadRunButtonsProps = {
  automationId: string;
  automationName: string;
};

/** Flow editor actions that run the flow on leads: a test run, and enrolling real leads. */
export function LeadRunButtons({
  automationId,
  automationName,
}: LeadRunButtonsProps) {
  const [showTest, setShowTest] = useState(false);

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setShowTest(true)}>
        <TestTube className="h-4 w-4 ml-1" />
        בדוק עם ליד
      </Button>
      {automationId && <EnrollLeadsButton automationId={automationId} />}
      <TestFlowWithLeadDialog
        open={showTest}
        onOpenChange={setShowTest}
        automationId={automationId}
        automationName={automationName}
      />
    </>
  );
}
