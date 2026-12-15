import type { UIEvent } from "react";
import { cn } from "@/lib/utils";
import { findLeadStatus } from "@/lib/leadFields";
import { BulkActionsToolbar } from "./BulkActionsToolbar";
import { LeadListFooter } from "./LeadListFooter";
import { LeadListHeader } from "./LeadListHeader";
import { LeadListItem } from "./LeadListItem";
import type { ChatViewLead, LeadsChatViewProps } from "./types";
import type { LeadBulkActions } from "./useLeadBulkActions";
import type { LeadSelection } from "./useLeadSelection";

type ListProps = Pick<
  LeadsChatViewProps,
  | "pipelineStages"
  | "leadStatuses"
  | "allTags"
  | "leadsTagsMap"
  | "isCompanyNameVisible"
  | "searchQuery"
  | "onSearchQueryChange"
  | "onLoadMore"
  | "loadedCount"
>;

interface LeadListPanelProps extends ListProps {
  isMobile: boolean;
  filteredListLeads: Array<ChatViewLead>;
  selection: LeadSelection;
  bulk: LeadBulkActions;
  onOpenLead: (leadId: string) => void;
  hasMore: boolean;
  remainingCount: number;
  isLoadingMore: boolean;
}

/** The searchable lead list on the side of the chat view. */
export function LeadListPanel(props: LeadListPanelProps) {
  const { isMobile, filteredListLeads, selection, bulk } = props;
  const { hasMore, isLoadingMore, onLoadMore } = props;
  const { multiSelectMode, selectedLeadIds } = selection;

  function handleScroll(event: UIEvent<HTMLDivElement>) {
    if (!hasMore || isLoadingMore || !onLoadMore) {
      return;
    }
    const el = event.currentTarget;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 120) {
      onLoadMore();
    }
  }

  return (
    <div
      className={cn(
        "border-s flex flex-col bg-muted/20 overflow-hidden min-h-0",
        isMobile ? "w-full flex-1" : "w-[25%] min-w-[240px] max-w-[25%]",
      )}
      dir="rtl"
    >
      <LeadListHeader
        isMobile={isMobile}
        searchQuery={props.searchQuery}
        onSearchQueryChange={props.onSearchQueryChange}
        multiSelectMode={multiSelectMode}
        onToggleMultiSelect={() =>
          multiSelectMode
            ? selection.exitMultiSelect()
            : selection.setMultiSelectMode(true)
        }
        count={filteredListLeads.length}
      />
      {multiSelectMode && (
        <BulkActionsToolbar
          selectedCount={selectedLeadIds.size}
          allSelected={selectedLeadIds.size === filteredListLeads.length}
          pipelineStages={props.pipelineStages}
          leadStatuses={props.leadStatuses}
          bulk={bulk}
          onToggleSelectAll={selection.toggleSelectAll}
          onExit={selection.exitMultiSelect}
        />
      )}
      <div
        className="flex-1 overflow-y-auto overflow-x-hidden"
        onScroll={handleScroll}
      >
        <div className="divide-y w-full">
          {filteredListLeads.map((lead) => (
            <LeadListItem
              key={lead.id}
              lead={lead}
              isSelected={lead.id === selection.selectedLeadId}
              isChecked={selectedLeadIds.has(lead.id)}
              multiSelectMode={multiSelectMode}
              stageInfo={props.pipelineStages.find((s) => s.id === lead.status)}
              statusInfo={findLeadStatus(
                lead.response_status,
                props.leadStatuses,
              )}
              tagIds={props.leadsTagsMap[lead.id] || []}
              allTags={props.allTags}
              isCompanyNameVisible={props.isCompanyNameVisible}
              onClick={() =>
                multiSelectMode
                  ? selection.toggleLeadSelection(lead.id)
                  : props.onOpenLead(lead.id)
              }
              onToggleChecked={() => selection.toggleLeadSelection(lead.id)}
            />
          ))}
          <LeadListFooter
            isEmpty={filteredListLeads.length === 0}
            searchQuery={props.searchQuery}
            onLoadMore={onLoadMore}
            hasMore={hasMore}
            remainingCount={props.remainingCount}
            isLoadingMore={isLoadingMore}
            loadedCount={props.loadedCount}
          />
        </div>
      </div>
    </div>
  );
}
