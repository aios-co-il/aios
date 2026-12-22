import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { StepSectionProps } from "../panel/stepSectionProps";

/** Days without activity for the inactive-lead trigger. */
export function InactiveLeadTriggerFields({
  node,
  handleConfigChange,
}: Pick<StepSectionProps, "node" | "handleConfigChange">) {
  return (
    <>
      {/* ── ליד לא פעיל ── */}
      {node.step_type === "trigger" &&
        node.action_type === "lead_inactive_days" && (
          <div className="space-y-3 bg-orange-500/10 border border-orange-500/30 rounded-lg p-3">
            <p className="text-xs font-semibold text-orange-600">
              הגדרת ליד לא פעיל
            </p>
            <div className="space-y-2">
              <Label className="text-right block">מספר ימים ללא פעילות</Label>
              <Input
                type="number"
                min={1}
                value={node.configuration?.inactive_days || 7}
                onChange={(e) =>
                  handleConfigChange(
                    "inactive_days",
                    parseInt(e.target.value) || 7,
                  )
                }
                className="text-right"
              />
            </div>
            <p className="text-xs text-muted-foreground text-right">
              יופעל בדיקה יומית אוטומטית.
            </p>
          </div>
        )}
    </>
  );
}
