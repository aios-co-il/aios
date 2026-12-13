import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { ACTION_OPTIONS, TRIGGER_CATEGORIES } from "../../stepConfigOptions";
import type { FlowNodeData } from "../../FlowNode";

interface StepTypeSelectProps {
  node: FlowNodeData;
  onUpdate: (nodeId: string, updates: Partial<FlowNodeData>) => void;
}

/** Trigger or action type picker; choosing a type clears the step's settings. */
export function StepTypeSelect({ node, onUpdate }: StepTypeSelectProps) {
  function handleActionTypeChange(value: string) {
    onUpdate(node.id, {
      action_type: value,
      configuration: {},
    });
  }

  return (
    <>
      {(node.step_type === "trigger" || node.step_type === "action") && (
        <div className="space-y-2">
          <Label className="text-right block">
            {node.step_type === "trigger" ? "סוג טריגר" : "סוג פעולה"}
          </Label>
          {node.step_type === "trigger" ? (
            <Select
              value={node.action_type || ""}
              onValueChange={handleActionTypeChange}
            >
              <SelectTrigger className="text-right">
                <SelectValue placeholder="בחר טריגר..." />
              </SelectTrigger>
              <SelectContent className="max-h-[400px]">
                {TRIGGER_CATEGORIES.map((cat) => (
                  <SelectGroup key={cat.label}>
                    <SelectLabel className="text-right text-xs font-bold text-muted-foreground py-1">
                      {cat.label}
                    </SelectLabel>
                    {cat.options.map((opt) => (
                      <SelectItem
                        key={opt.value}
                        value={opt.value}
                        className="text-right"
                      >
                        {opt.label}
                      </SelectItem>
                    ))}
                    <SelectSeparator />
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Select
              value={node.action_type || ""}
              onValueChange={handleActionTypeChange}
            >
              <SelectTrigger className="text-right">
                <SelectValue placeholder="בחר פעולה..." />
              </SelectTrigger>
              <SelectContent>
                {ACTION_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      )}
    </>
  );
}
