import { useState } from "react";
import { TestTube } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { TriggerTestPanel } from "./TriggerTestPanel";
import { NodeIconDisplay } from "./nodeIcons";
import type { FlowNodeData } from "./FlowNode";
import { DelayStepConfig } from "./DelayStepConfig";
import { getAvailableFields } from "./availableFields";
import { useNodeConfigChange } from "./step-config/useNodeConfigChange";
import { ActionSections } from "./step-config/actions/ActionSections";
import { ConditionStepConfig } from "./step-config/logic/ConditionStepConfig";
import { FlowControlSteps } from "./step-config/logic/FlowControlSteps";
import { SwitchStepConfig } from "./step-config/logic/SwitchStepConfig";
import { StepTypeSelect } from "./step-config/panel/StepTypeSelect";
import { stepTitle } from "./step-config/panel/stepTitle";
import type { StepSectionProps } from "./step-config/panel/stepSectionProps";
import { TriggerSections } from "./step-config/triggers/TriggerSections";

interface StepConfigPanelProps {
  node: FlowNodeData | null;
  open: boolean;
  onClose: () => void;
  onUpdate: (nodeId: string, updates: Partial<FlowNodeData>) => void;
  allNodes?: Array<FlowNodeData>;
  automationId?: string;
  automationName?: string;
}

export function StepConfigPanel({
  node,
  open,
  onClose,
  onUpdate,
  allNodes = [],
  automationId,
  automationName,
}: StepConfigPanelProps) {
  const { tenant } = useCurrentTenant();
  const tenantId = tenant?.id;
  const [showTriggerTest, setShowTriggerTest] = useState(false);
  const { handleConfigChange, handleBulkConfigChange } = useNodeConfigChange(
    node,
    onUpdate,
  );

  if (!node) {
    return null;
  }

  const trigger = allNodes.find((n) => n.step_type === "trigger");
  const triggerType = trigger?.action_type;
  const sectionProps: StepSectionProps = {
    node,
    tenantId,
    availableFields: getAvailableFields(triggerType, trigger?.configuration),
    triggerType,
    automationId,
    onUpdate,
    handleConfigChange,
    handleBulkConfigChange,
  };
  const testAutomationId =
    node.step_type === "trigger" ? automationId : undefined;

  return (
    <>
      <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
        <SheetContent
          side="left"
          className="w-[360px] sm:w-[400px] overflow-y-auto"
        >
          <SheetHeader>
            <div className="flex items-center gap-3" dir="rtl">
              <div className="w-9 h-9 rounded-xl bg-muted flex items-center justify-center shrink-0 border">
                <NodeIconDisplay
                  stepType={node.step_type}
                  actionType={node.action_type}
                  size={20}
                />
              </div>
              <SheetTitle className="text-right text-base">
                {stepTitle(node.step_type)}
              </SheetTitle>
            </div>
          </SheetHeader>

          <div className="space-y-4 mt-6">
            <div className="space-y-2">
              <Label className="text-right block">שם הצעד</Label>
              <Input
                value={node.label || ""}
                onChange={(e) => onUpdate(node.id, { label: e.target.value })}
                placeholder="שם מותאם אישית (אופציונלי)"
                className="text-right"
              />
            </div>
            <StepTypeSelect node={node} onUpdate={onUpdate} />
            <TriggerSections {...sectionProps} />
            {node.step_type === "delay" && (
              <DelayStepConfig
                configuration={node.configuration}
                onChange={handleConfigChange}
              />
            )}
            <ConditionStepConfig {...sectionProps} />
            <SwitchStepConfig {...sectionProps} />
            <FlowControlSteps {...sectionProps} />
            <ActionSections {...sectionProps} />
          </div>

          {testAutomationId && (
            <div className="border-t pt-4">
              <Button
                variant="outline"
                size="sm"
                className="w-full gap-2 border-dashed hover:border-primary hover:text-primary"
                onClick={() => setShowTriggerTest(true)}
              >
                <TestTube className="h-4 w-4" />
                בדוק טריגר זה
              </Button>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {testAutomationId && (
        <TriggerTestPanel
          open={showTriggerTest}
          onOpenChange={setShowTriggerTest}
          automationId={testAutomationId}
          automationName={automationName || "אוטומציה"}
          triggerType={node.action_type || ""}
          triggerConfig={node.configuration}
        />
      )}
    </>
  );
}
