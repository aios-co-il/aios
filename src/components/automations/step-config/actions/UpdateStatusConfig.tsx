import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { StatusStageSelect } from "../../status-stage/StatusStageSelect";
import { StatusTriggersOption } from "../../StatusTriggersOption";
import { decodeStatusSelection } from "../../../../../supabase/functions/_shared/automation-status/selection.ts";
import { encodeStoredActionStatus } from "../../../../../supabase/functions/_shared/automation-status/stored.ts";
import type { StepSectionProps } from "../panel/stepSectionProps";

/** Entity and new status or funnel stage of the update-status action. */
export function UpdateStatusConfig({
  node,
  tenantId,
  handleConfigChange,
  handleBulkConfigChange,
}: Pick<
  StepSectionProps,
  "node" | "tenantId" | "handleConfigChange" | "handleBulkConfigChange"
>) {
  return (
    <>
      {/* Status update config */}
      {node.action_type === "update_status" && (
        <>
          <div className="space-y-2">
            <Label className="text-right block">סוג ישות</Label>
            <Select
              value={node.configuration?.entity || ""}
              onValueChange={(v) => handleConfigChange("entity", v)}
            >
              <SelectTrigger className="text-right">
                <SelectValue placeholder="בחר..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="lead">ליד</SelectItem>
                <SelectItem value="task">משימה</SelectItem>
                <SelectItem value="client">לקוח</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label className="text-right block">סטטוס או שלב חדש</Label>
            <StatusStageSelect
              tenantId={tenantId}
              scope={
                node.configuration?.entity === "task"
                  ? "task"
                  : node.configuration?.entity === "client"
                    ? "client"
                    : "lead"
              }
              value={encodeStoredActionStatus(node.configuration)}
              placeholder="בחר סטטוס או שלב במשפך"
              onChange={(encoded) => {
                const { kind, value } = decodeStatusSelection(encoded);
                handleBulkConfigChange({
                  status: value,
                  status_field:
                    kind === "pipeline_stage" || kind === "response_status"
                      ? kind
                      : null,
                });
              }}
            />
            <p className="text-xs text-muted-foreground text-right">
              סטטוס תגובה מעדכן את סטטוס הליד. שלב במשפך מעביר את הליד לעמודה
              בלוח. לשליחת הסכם בחרו «שלח הסכם».
            </p>
          </div>
          {(!node.configuration?.entity ||
            node.configuration.entity === "lead") && (
            <StatusTriggersOption
              checked={node.configuration?.fire_status_triggers === true}
              onChange={(checked) =>
                handleConfigChange("fire_status_triggers", checked)
              }
            />
          )}
        </>
      )}
    </>
  );
}
