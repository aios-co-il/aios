import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { StepSectionProps } from "../panel/stepSectionProps";

/** Field, operator and value of an IF step. */
export function ConditionStepConfig({
  node,
  availableFields,
  handleConfigChange,
}: Pick<StepSectionProps, "node" | "availableFields" | "handleConfigChange">) {
  return (
    <>
      {/* ── CONDITION (IF) config ── */}
      {node.step_type === "condition" && (
        <div className="space-y-3">
          <div className="space-y-2">
            <Label className="text-right block">שדה לבדיקה</Label>
            <Select
              value={node.configuration?.condition_field || ""}
              onValueChange={(v) => handleConfigChange("condition_field", v)}
            >
              <SelectTrigger className="text-right">
                <SelectValue placeholder="בחר שדה..." />
              </SelectTrigger>
              <SelectContent>
                {availableFields.map((f) => (
                  <SelectItem key={f.key} value={f.key}>
                    {f.label}
                  </SelectItem>
                ))}
                <SelectItem value="status">סטאטוס</SelectItem>
                <SelectItem value="source">מקור</SelectItem>
                <SelectItem value="message_text">טקסט הודעה</SelectItem>
                <SelectItem value="previous_step_output">
                  פלט צעד קודם
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label className="text-right block">אופרטור</Label>
            <Select
              value={node.configuration?.condition_operator || "equals"}
              onValueChange={(v) => handleConfigChange("condition_operator", v)}
            >
              <SelectTrigger className="text-right">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="equals">שווה ל</SelectItem>
                <SelectItem value="not_equals">לא שווה ל</SelectItem>
                <SelectItem value="contains">מכיל</SelectItem>
                <SelectItem value="not_contains">לא מכיל</SelectItem>
                <SelectItem value="starts_with">מתחיל ב</SelectItem>
                <SelectItem value="greater_than">גדול מ</SelectItem>
                <SelectItem value="less_than">קטן מ</SelectItem>
                <SelectItem value="is_empty">ריק</SelectItem>
                <SelectItem value="is_not_empty">לא ריק</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {!["is_empty", "is_not_empty"].includes(
            node.configuration?.condition_operator || "",
          ) && (
            <div className="space-y-2">
              <Label className="text-right block">ערך לבדיקה</Label>
              <Input
                value={node.configuration?.condition_value || ""}
                onChange={(e) =>
                  handleConfigChange("condition_value", e.target.value)
                }
                placeholder="הזן ערך..."
                className="text-right"
              />
            </div>
          )}
          <p className="text-xs text-muted-foreground text-right bg-muted/50 p-2 rounded">
            כן → נתיב ירוק &nbsp;|&nbsp; לא → נתיב אדום
          </p>
        </div>
      )}
    </>
  );
}
