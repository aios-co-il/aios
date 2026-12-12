import {
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ACTION_TYPE_LABELS } from "../FlowNode";
import { NodeIconDisplay } from "../nodeIcons";

interface TriggerTestHeaderProps {
  triggerType: string;
  automationName: string;
}

/** Title of the panel: the trigger's icon and name and the automation run. */
export function TriggerTestHeader({
  triggerType,
  automationName,
}: TriggerTestHeaderProps) {
  const triggerLabel = ACTION_TYPE_LABELS[triggerType] || triggerType;
  return (
    <SheetHeader>
      <SheetTitle className="flex items-center gap-2 text-right">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-muted">
          <NodeIconDisplay
            stepType="trigger"
            actionType={triggerType}
            size={18}
          />
        </div>
        בדיקת טריגר
      </SheetTitle>
      <SheetDescription className="text-right">
        <span className="font-medium text-foreground">{triggerLabel}</span>
        <br />
        <span className="text-xs">
          הרצה ידנית של האוטומציה: {automationName}
        </span>
      </SheetDescription>
    </SheetHeader>
  );
}
