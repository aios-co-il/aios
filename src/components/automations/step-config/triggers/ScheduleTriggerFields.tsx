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

/** Daily, weekly and monthly schedule trigger settings. */
export function ScheduleTriggerFields({
  node,
  handleConfigChange,
}: Pick<StepSectionProps, "node" | "handleConfigChange">) {
  return (
    <>
      {/* ── לוח זמנים – יומי ── */}
      {node.step_type === "trigger" &&
        node.action_type === "scheduled_daily" && (
          <div className="space-y-3 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
            <p className="text-xs font-semibold text-amber-600">
              הגדרת טריגר יומי
            </p>
            <div className="space-y-2">
              <Label className="text-right block">שעת הפעלה</Label>
              <Input
                type="time"
                value={node.configuration?.schedule_time || "08:00"}
                onChange={(e) =>
                  handleConfigChange("schedule_time", e.target.value)
                }
                dir="ltr"
              />
            </div>
          </div>
        )}

      {/* ── לוח זמנים – שבועי ── */}
      {node.step_type === "trigger" &&
        node.action_type === "scheduled_weekly" && (
          <div className="space-y-3 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
            <p className="text-xs font-semibold text-amber-600">
              הגדרת טריגר שבועי
            </p>
            <div className="space-y-2">
              <Label className="text-right block">יום בשבוע</Label>
              <Select
                value={node.configuration?.schedule_day || "1"}
                onValueChange={(v) => handleConfigChange("schedule_day", v)}
              >
                <SelectTrigger className="text-right">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">אחד</SelectItem>
                  <SelectItem value="1">שני</SelectItem>
                  <SelectItem value="2">שלישי</SelectItem>
                  <SelectItem value="3">רביעי</SelectItem>
                  <SelectItem value="4">חמישי</SelectItem>
                  <SelectItem value="5">שישי</SelectItem>
                  <SelectItem value="6">שבת</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-right block">שעת הפעלה</Label>
              <Input
                type="time"
                value={node.configuration?.schedule_time || "08:00"}
                onChange={(e) =>
                  handleConfigChange("schedule_time", e.target.value)
                }
                dir="ltr"
              />
            </div>
          </div>
        )}

      {/* ── לוח זמנים – חודשי ── */}
      {node.step_type === "trigger" &&
        node.action_type === "scheduled_monthly" && (
          <div className="space-y-3 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
            <p className="text-xs font-semibold text-amber-600">
              הגדרת טריגר חודשי
            </p>
            <div className="space-y-2">
              <Label className="text-right block">יום בחודש (1-28)</Label>
              <Input
                type="number"
                min={1}
                max={28}
                value={node.configuration?.schedule_day_of_month || 1}
                onChange={(e) =>
                  handleConfigChange(
                    "schedule_day_of_month",
                    parseInt(e.target.value) || 1,
                  )
                }
                className="text-right"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-right block">שעת הפעלה</Label>
              <Input
                type="time"
                value={node.configuration?.schedule_time || "08:00"}
                onChange={(e) =>
                  handleConfigChange("schedule_time", e.target.value)
                }
                dir="ltr"
              />
            </div>
          </div>
        )}
    </>
  );
}
