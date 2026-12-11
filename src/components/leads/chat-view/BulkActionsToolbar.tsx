import { Archive, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StageSelectItems, StatusSelectItems } from "./StageSelectItems";
import type { ChatViewStage, ChatViewStatus } from "./types";
import type { LeadBulkActions } from "./useLeadBulkActions";

interface BulkActionsToolbarProps {
  selectedCount: number;
  allSelected: boolean;
  pipelineStages: Array<ChatViewStage>;
  leadStatuses: Array<ChatViewStatus>;
  bulk: LeadBulkActions;
  onToggleSelectAll: () => void;
  onExit: () => void;
}

/** Multi-select bar: select all, then change stage or status, or archive the checked leads. */
export function BulkActionsToolbar({
  selectedCount,
  allSelected,
  pipelineStages,
  leadStatuses,
  bulk,
  onToggleSelectAll,
  onExit,
}: BulkActionsToolbarProps) {
  return (
    <div className="p-2 border-b bg-primary/5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Button
          size="sm"
          variant="ghost"
          className="h-7 text-xs"
          onClick={onToggleSelectAll}
        >
          {allSelected ? "בטל הכל" : "בחר הכל"}
        </Button>
        <span className="text-xs font-medium text-muted-foreground">
          {selectedCount} נבחרו
        </span>
        <Button
          size="sm"
          variant="ghost"
          className="h-7 w-7 p-0"
          onClick={onExit}
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
      {selectedCount > 0 && (
        <div className="flex items-center gap-1 flex-wrap">
          <Select
            onValueChange={bulk.handleBulkStageChange}
            disabled={bulk.bulkActionLoading}
          >
            <SelectTrigger className="h-7 text-[11px] w-auto min-w-[80px]">
              <SelectValue placeholder="שלב" />
            </SelectTrigger>
            <SelectContent className="bg-background z-[100]">
              <StageSelectItems stages={pipelineStages} />
            </SelectContent>
          </Select>

          <Select
            onValueChange={(v) =>
              bulk.handleBulkResponseStatusChange(v === "none" ? null : v)
            }
            disabled={bulk.bulkActionLoading}
          >
            <SelectTrigger className="h-7 text-[11px] w-auto min-w-[80px]">
              <SelectValue placeholder="סטטוס" />
            </SelectTrigger>
            <SelectContent className="bg-background z-[100]">
              <SelectItem value="none">ללא סטטוס</SelectItem>
              <StatusSelectItems statuses={leadStatuses} />
            </SelectContent>
          </Select>

          <Button
            size="sm"
            variant="destructive"
            className="h-7 text-[11px] gap-1"
            onClick={bulk.handleBulkDelete}
            disabled={bulk.bulkActionLoading}
          >
            <Archive className="h-3 w-3" />
            לארכיון
          </Button>
        </div>
      )}
    </div>
  );
}
