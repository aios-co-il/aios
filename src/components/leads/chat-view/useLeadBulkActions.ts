import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { archiveLeads } from "@/lib/leadArchive";
import type { ChatViewLead } from "./types";
import type { LeadSelection } from "./useLeadSelection";

function errorMessage(error: unknown) {
  return (error as { message?: string }).message;
}

/** Archiving one or the checked leads, and bulk stage / response-status updates. */
export function useLeadBulkActions(
  leads: Array<ChatViewLead>,
  selection: LeadSelection,
) {
  const queryClient = useQueryClient();
  const { tenantId } = useCurrentTenant();
  const [bulkActionLoading, setBulkActionLoading] = useState(false);
  const {
    selectedLeadIds,
    selectedLeadId,
    setSelectedLeadId,
    exitMultiSelect,
  } = selection;

  function invalidateLeads(withArchive: boolean) {
    queryClient.invalidateQueries({ queryKey: ["leads-table", tenantId] });
    queryClient.invalidateQueries({ queryKey: ["leads-kanban", tenantId] });
    queryClient.invalidateQueries({ queryKey: ["leads-count", tenantId] });
    if (withArchive) {
      queryClient.invalidateQueries({ queryKey: ["leads-archive", tenantId] });
    }
  }

  async function handleDelete(id: string) {
    if (
      !window.confirm(
        "להעביר את הליד לארכיון? הוא יישמר ואפשר לשחזר. מחיקה לצמיתות רק מארכיון הלידים.",
      )
    ) {
      return;
    }
    try {
      await archiveLeads([id]);
      toast.success("הליד הועבר לארכיון");
      const idx = leads.findIndex((l) => l.id === id);
      const next = leads[idx + 1] || leads[idx - 1] || null;
      setSelectedLeadId(next?.id || null);
      invalidateLeads(true);
    } catch (error) {
      toast.error("שגיאה בהעברה לארכיון: " + errorMessage(error));
    }
  }

  async function handleBulkDelete() {
    if (selectedLeadIds.size === 0) {
      return;
    }
    const confirmed = window.confirm(
      `להעביר ${selectedLeadIds.size} לידים לארכיון? מחיקה לצמיתות רק מארכיון הלידים.`,
    );
    if (!confirmed) {
      return;
    }
    setBulkActionLoading(true);
    try {
      await archiveLeads(Array.from(selectedLeadIds));
      toast.success(`${selectedLeadIds.size} לידים הועברו לארכיון`);
      if (selectedLeadIds.has(selectedLeadId || "")) {
        setSelectedLeadId(null);
      }
      exitMultiSelect();
      invalidateLeads(true);
    } catch (error) {
      toast.error("שגיאה בהעברה לארכיון: " + errorMessage(error));
    } finally {
      setBulkActionLoading(false);
    }
  }

  /** Same update on every checked lead; RLS limits it to the user's tenant. */
  async function bulkUpdate(
    values: { status: string } | { response_status: string | null },
  ) {
    if (selectedLeadIds.size === 0) {
      return;
    }
    setBulkActionLoading(true);
    try {
      const { error } = await supabase
        .from("leads")
        .update(values)
        .in("id", Array.from(selectedLeadIds));
      if (error) {
        throw error;
      }
      toast.success(`${selectedLeadIds.size} לידים עודכנו`);
      exitMultiSelect();
      invalidateLeads(false);
    } catch (error) {
      toast.error("שגיאה בעדכון: " + errorMessage(error));
    } finally {
      setBulkActionLoading(false);
    }
  }

  return {
    bulkActionLoading,
    handleDelete,
    handleBulkDelete,
    handleBulkStageChange: (stageId: string) => bulkUpdate({ status: stageId }),
    handleBulkResponseStatusChange: (statusKey: string | null) =>
      bulkUpdate({ response_status: statusKey }),
  };
}

export type LeadBulkActions = ReturnType<typeof useLeadBulkActions>;
