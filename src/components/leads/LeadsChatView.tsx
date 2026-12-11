import { useMemo, useState } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { CallDialog } from "@/components/telephony/CallDialog";
import { cn } from "@/lib/utils";
import { ManagePipelineStagesDialog } from "@/components/forms/ManagePipelineStagesDialog";
import { ManageLeadStatusesDialog } from "@/components/forms/ManageLeadStatusesDialog";
import { filterListLeads } from "./chat-view/filterListLeads";
import { LeadDetailPanel } from "./chat-view/LeadDetailPanel";
import { LeadListPanel } from "./chat-view/LeadListPanel";
import type { LeadsChatViewProps } from "./chat-view/types";
import { useLeadBulkActions } from "./chat-view/useLeadBulkActions";
import { useLeadSelection } from "./chat-view/useLeadSelection";

/** Leads as a chat app: a searchable list beside the open lead's record. */
export function LeadsChatView(props: LeadsChatViewProps) {
  const { leads, searchQuery, presentation = "split" } = props;
  const isMobile = useIsMobile();
  const isDialog = presentation === "dialog";
  const [activeTab, setActiveTab] = useState("details");
  const [manageStagesOpen, setManageStagesOpen] = useState(false);
  const [manageStatusesOpen, setManageStatusesOpen] = useState(false);
  const [callDialogOpen, setCallDialogOpen] = useState(false);

  const filteredListLeads = useMemo(
    () => filterListLeads(leads, searchQuery),
    [leads, searchQuery],
  );
  const selection = useLeadSelection({
    leads,
    filteredListLeads,
    initialLeadId: props.initialLeadId,
    isDialog,
    isMobile,
  });
  const bulk = useLeadBulkActions(leads, selection);
  const { selectedLead, selectedLeadId, setSelectedLeadId } = selection;
  const selectedLeadTagIds = selectedLead
    ? props.leadsTagsMap[selectedLead.id] || []
    : [];

  return (
    <div
      className={cn(
        "flex h-full min-h-0 max-h-full overflow-hidden bg-background w-full max-w-full",
        isDialog || isMobile ? "border-0 rounded-none" : "border rounded-lg",
      )}
      dir="rtl"
    >
      {!isDialog && (!isMobile || !selectedLeadId) && (
        <LeadListPanel
          {...props}
          isMobile={isMobile}
          filteredListLeads={filteredListLeads}
          selection={selection}
          bulk={bulk}
          onOpenLead={(leadId) => {
            setSelectedLeadId(leadId);
            setActiveTab("details");
          }}
          hasMore={props.hasMore ?? false}
          remainingCount={props.remainingCount ?? 0}
          isLoadingMore={props.isLoadingMore ?? false}
        />
      )}
      {(isDialog || !isMobile || selectedLeadId) && (
        <LeadDetailPanel
          {...props}
          lead={selectedLead}
          tagIds={selectedLeadTagIds}
          isMobile={isMobile}
          isDialog={isDialog}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onBack={() => setSelectedLeadId(null)}
          onManageStages={() => setManageStagesOpen(true)}
          onManageStatuses={() => setManageStatusesOpen(true)}
          onCall={() => setCallDialogOpen(true)}
          onDelete={bulk.handleDelete}
        />
      )}

      <ManagePipelineStagesDialog
        open={manageStagesOpen}
        onOpenChange={setManageStagesOpen}
        showTrigger={false}
      />
      <ManageLeadStatusesDialog
        open={manageStatusesOpen}
        onOpenChange={setManageStatusesOpen}
        showTrigger={false}
      />

      {selectedLead?.phone && (
        <CallDialog
          open={callDialogOpen}
          onOpenChange={setCallDialogOpen}
          phoneNumber={selectedLead.phone}
          contactName={
            selectedLead.contact_name || selectedLead.company_name || "ליד"
          }
          leadId={selectedLead.id}
        />
      )}
    </div>
  );
}
