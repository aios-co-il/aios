import { useState } from "react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { canRunManualTest, canRunTest } from "./canRunTest";
import { searchLeads } from "./leadNotes";
import { TestFlowFooter } from "./TestFlowFooter";
import { TestFlowHeader } from "./TestFlowHeader";
import { TestFlowTabs } from "./TestFlowTabs";
import { TestRunResults } from "./TestRunResults";
import type { InputMode } from "./types";
import { EMPTY_MANUAL_LEAD } from "./types";
import { useFacebookPull } from "./useFacebookPull";
import { useFlowTestRun } from "./useFlowTestRun";
import { useFlowTrigger } from "./useFlowTrigger";
import { useLastMessage } from "./useLastMessage";
import { useLeadFilters } from "./useLeadFilters";
import { useLeadSelection } from "./useLeadSelection";
import { useLeadsForFlowTest } from "./useLeadsForFlowTest";
import { WhatsAppMessageSection } from "./WhatsAppMessageSection";

interface TestFlowWithLeadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  automationId: string;
  automationName: string;
}

/** Runs an automation in test mode on picked leads, typed-in data or the last WhatsApp message. */
export function TestFlowWithLeadDialog({
  open,
  onOpenChange,
  automationId,
  automationName,
}: TestFlowWithLeadDialogProps) {
  const { tenantId } = useCurrentTenant();
  const selection = useLeadSelection();
  const filters = useLeadFilters(selection.clear);
  const { dateFilter } = filters;
  const { dateRange, searchQuery } = filters.tabProps;
  const [inputMode, setInputMode] = useState<InputMode>("select");
  const [manualData, setManualData] = useState(EMPTY_MANUAL_LEAD);
  const trigger = useFlowTrigger(automationId, open);
  const { triggerConfig, isWhatsAppTrigger } = trigger;
  const formId = triggerConfig?.facebook_form_id || null;
  const formName = triggerConfig?.facebook_form_name || null;
  const integrationId = triggerConfig?.facebook_integration_id || null;
  const facebook = useFacebookPull({
    tenantId,
    formId,
    integrationId,
    dateFilter,
    dateRange,
    onPulled: selection.clear,
  });
  const { data: leads = [], isLoading: leadsLoading } = useLeadsForFlowTest(
    tenantId,
    open,
    dateFilter,
    formId,
    formName,
  );
  const listLeads = facebook.fbLeads ?? leads;
  const shownLeads = searchLeads(listLeads, searchQuery);
  const lastMessage = useLastMessage(tenantId, triggerConfig);
  const run = useFlowTestRun({
    ...trigger,
    automationId,
    tenantId,
    message: lastMessage.message,
    inputMode,
    manualData,
    selectedLeadIds: selection.selectedIds,
    leads: listLeads,
  });

  function handleClose() {
    facebook.reset();
    selection.clear();
    run.setResults([]);
    lastMessage.setMessage(null);
    filters.clearSearch();
    setInputMode("select");
    setManualData(EMPTY_MANUAL_LEAD);
    onOpenChange(false);
  }

  const canRun = canRunTest({
    isWhatsAppTrigger,
    hasMessage: !!lastMessage.message,
    inputMode,
    manualData,
    selectedCount: selection.selectedIds.size,
  });

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col" dir="rtl">
        <TestFlowHeader
          automationName={automationName}
          isWhatsAppTrigger={isWhatsAppTrigger}
        />

        <ScrollArea className="flex-1 overflow-y-auto">
          <div className="space-y-4 py-2 px-1">
            {isWhatsAppTrigger && (
              <WhatsAppMessageSection
                triggerConfig={triggerConfig}
                message={lastMessage.message}
                isFetching={lastMessage.isFetching}
                onFetch={lastMessage.fetchLastMessage}
              />
            )}
            <TestFlowTabs
              inputMode={inputMode}
              onInputModeChange={setInputMode}
              select={{
                ...filters.tabProps,
                canPullFacebook: Boolean(formId && integrationId),
                isPullingFacebook: facebook.isSyncing,
                onPullFacebook: facebook.pull,
                leadsLoading,
                allLeads: listLeads,
                shownLeads,
                selectedIds: selection.selectedIds,
                onToggleLead: selection.toggle,
                onToggleAll: () =>
                  selection.toggleAll(shownLeads.map((l) => l.id)),
                showFormBadge: Boolean(formId),
              }}
              manualData={manualData}
              onManualChange={setManualData}
              canRunManual={canRunManualTest(manualData)}
            />
            {run.results.length > 0 && <TestRunResults results={run.results} />}
          </div>
        </ScrollArea>

        <TestFlowFooter
          onClose={handleClose}
          onRun={() => run.mutation.mutate()}
          canRun={canRun}
          isRunning={run.mutation.isPending}
          inputMode={inputMode}
          selectedCount={selection.selectedIds.size}
        />
      </DialogContent>
    </Dialog>
  );
}
