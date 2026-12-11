import { useCallback, useEffect, useMemo, useState } from "react";
import type { ChatViewLead } from "./types";

interface SelectionOptions {
  leads: Array<ChatViewLead>;
  filteredListLeads: Array<ChatViewLead>;
  initialLeadId?: string;
  isDialog: boolean;
  isMobile: boolean;
}

/** The open lead, and the checked leads of multi-select mode. */
export function useLeadSelection({
  leads,
  filteredListLeads,
  initialLeadId,
  isDialog,
  isMobile,
}: SelectionOptions) {
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(
    initialLeadId ?? null,
  );
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<string>>(
    new Set(),
  );

  useEffect(() => {
    if (initialLeadId) {
      setSelectedLeadId(initialLeadId);
    }
  }, [initialLeadId]);

  // Auto-select first lead on desktop only. The table popup stays on the opened lead.
  useEffect(() => {
    if (isDialog) {
      return;
    }
    if (!isMobile && !selectedLeadId && leads.length > 0) {
      setSelectedLeadId(leads[0].id);
    }
  }, [isDialog, isMobile, leads, selectedLeadId]);

  const selectedLead = useMemo(() => {
    return leads.find((l) => l.id === selectedLeadId) || null;
  }, [leads, selectedLeadId]);

  const toggleLeadSelection = useCallback((leadId: string) => {
    setSelectedLeadIds((prev) => {
      const next = new Set(prev);
      if (next.has(leadId)) {
        next.delete(leadId);
      } else {
        next.add(leadId);
      }
      return next;
    });
  }, []);

  const toggleSelectAll = useCallback(() => {
    if (selectedLeadIds.size === filteredListLeads.length) {
      setSelectedLeadIds(new Set());
    } else {
      setSelectedLeadIds(new Set(filteredListLeads.map((l) => l.id)));
    }
  }, [filteredListLeads, selectedLeadIds.size]);

  const exitMultiSelect = useCallback(() => {
    setMultiSelectMode(false);
    setSelectedLeadIds(new Set());
  }, []);

  return {
    selectedLeadId,
    setSelectedLeadId,
    selectedLead,
    multiSelectMode,
    setMultiSelectMode,
    selectedLeadIds,
    toggleLeadSelection,
    toggleSelectAll,
    exitMultiSelect,
  };
}

export type LeadSelection = ReturnType<typeof useLeadSelection>;
