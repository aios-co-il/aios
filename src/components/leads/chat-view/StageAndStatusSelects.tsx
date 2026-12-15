import { Settings2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  findLeadStatus,
  responseStatusSelectValue,
  unmatchedResponseStatusValue,
} from "@/lib/leadFields";
import { StageSelectItems, StatusSelectItems } from "./StageSelectItems";
import type { ChatViewLead, LeadsChatViewProps } from "./types";

type SelectsProps = Pick<
  LeadsChatViewProps,
  | "pipelineStages"
  | "leadStatuses"
  | "onStatusChange"
  | "onResponseStatusChange"
> & {
  lead: ChatViewLead;
  onManageStages: () => void;
  onManageStatuses: () => void;
};

const triggerClass = "h-8 text-xs w-auto min-w-[100px] border-2 font-medium";

function ManageButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <div className="border-t mt-1 pt-1">
      <button
        type="button"
        className="w-full flex items-center gap-2 px-2 py-1.5 text-sm hover:bg-muted rounded cursor-pointer"
        onClick={onClick}
      >
        <Settings2 className="h-4 w-4" />
        {label}
      </button>
    </div>
  );
}

/** The open lead's pipeline stage and response status pickers. */
export function StageAndStatusSelects({
  lead,
  pipelineStages,
  leadStatuses,
  onStatusChange,
  onResponseStatusChange,
  onManageStages,
  onManageStatuses,
}: SelectsProps) {
  const stageColor = pipelineStages.find((s) => s.id === lead.status)?.hexColor;
  const statusColor = findLeadStatus(lead.response_status, leadStatuses)?.color;
  return (
    <>
      <Select
        value={lead.status}
        onValueChange={(value) => onStatusChange(lead.id, value)}
      >
        <SelectTrigger
          className={triggerClass}
          style={{ backgroundColor: stageColor, color: "#fff" }}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="bg-background z-[100]">
          <StageSelectItems stages={pipelineStages} />
          <ManageButton label="ניהול שלבים" onClick={onManageStages} />
        </SelectContent>
      </Select>

      <Select
        value={responseStatusSelectValue(lead.response_status, leadStatuses)}
        onValueChange={(value) =>
          onResponseStatusChange(lead.id, value === "none" ? null : value)
        }
      >
        <SelectTrigger
          className={triggerClass}
          style={{
            backgroundColor: statusColor || undefined,
            color: statusColor ? "#fff" : undefined,
          }}
        >
          <SelectValue placeholder="סטטוס" />
        </SelectTrigger>
        <SelectContent className="bg-background z-[100]">
          <SelectItem value="none">ללא סטטוס</SelectItem>
          {unmatchedResponseStatusValue(lead.response_status, leadStatuses) && (
            <SelectItem value={lead.response_status}>
              {lead.response_status}
            </SelectItem>
          )}
          <StatusSelectItems statuses={leadStatuses} />
          <ManageButton label="ניהול סטטוסים" onClick={onManageStatuses} />
        </SelectContent>
      </Select>
    </>
  );
}
