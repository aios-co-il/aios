import { ExecutionHistoryPanel } from "../ExecutionHistoryPanel";
import { ManualTriggerDialog } from "../ManualTriggerDialog";

interface FlowDialogsProps {
  automationId: string;
  automationName: string;
  showManualTrigger: boolean;
  onManualTriggerChange: (open: boolean) => void;
  showHistory: boolean;
  onHistoryClose: () => void;
}

/** The manual-run dialog and the run history panel of the flow. */
export function FlowDialogs(p: FlowDialogsProps) {
  return (
    <>
      <ManualTriggerDialog
        open={p.showManualTrigger}
        onOpenChange={p.onManualTriggerChange}
        automationId={p.automationId}
        automationName={p.automationName}
      />
      <ExecutionHistoryPanel
        open={p.showHistory}
        onClose={p.onHistoryClose}
        automationId={p.automationId}
      />
    </>
  );
}
