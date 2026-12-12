import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { StepSectionProps } from "../panel/stepSectionProps";

/** Google Sheets and Google Calendar trigger settings. */
export function GoogleTriggerFields({
  node,
  handleConfigChange,
}: Pick<StepSectionProps, "node" | "handleConfigChange">) {
  return (
    <>
      {/* ── Google Sheets ── */}
      {node.step_type === "trigger" &&
        (node.action_type === "google_sheet_new_row" ||
          node.action_type === "google_sheet_row_updated") && (
          <div className="space-y-3 bg-green-500/10 border border-green-500/30 rounded-lg p-3">
            <p className="text-xs font-semibold text-green-600">
              הגדרת Google Sheets
            </p>
            <div className="space-y-2">
              <Label className="text-right block">Spreadsheet ID</Label>
              <Input
                value={node.configuration?.sheet_id || ""}
                onChange={(e) => handleConfigChange("sheet_id", e.target.value)}
                placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms"
                dir="ltr"
                className="font-mono text-xs"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-right block">
                שם הגיליון (Sheet Name)
              </Label>
              <Input
                value={node.configuration?.sheet_name || ""}
                onChange={(e) =>
                  handleConfigChange("sheet_name", e.target.value)
                }
                placeholder="Sheet1"
                dir="ltr"
              />
            </div>
          </div>
        )}

      {/* ── Google Calendar ── */}
      {node.step_type === "trigger" &&
        node.action_type === "google_calendar_event_created" && (
          <div className="space-y-3 bg-blue-500/10 border border-blue-500/30 rounded-lg p-3">
            <p className="text-xs font-semibold text-blue-600">
              הגדרת Google Calendar
            </p>
            <div className="space-y-2">
              <Label className="text-right block">
                סנן בכותרת האירוע (אופציונלי)
              </Label>
              <Input
                value={node.configuration?.calendar_title_filter || ""}
                onChange={(e) =>
                  handleConfigChange("calendar_title_filter", e.target.value)
                }
                placeholder="למשל: פגישה"
                className="text-right"
              />
            </div>
          </div>
        )}
    </>
  );
}
