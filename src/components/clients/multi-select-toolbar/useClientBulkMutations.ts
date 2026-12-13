/**
 * The toolbar's bulk writes on the selected clients: agency, status and
 * delete. Each filters by the selected ids and relies on RLS for the tenant.
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { BulkClientStatus } from "./bulkStatusOptions";

type BulkInput = {
  selectedIds: Array<string>;
  tenantId?: string | null;
  onClearSelection: () => void;
  onDeleted: () => void;
};

async function updateSelected(
  selectedIds: Array<string>,
  values: { agency_id: string } | { status: BulkClientStatus },
): Promise<void> {
  const { error } = await supabase
    .from("clients")
    .update(values)
    .in("id", selectedIds);
  if (error) {
    throw error;
  }
}

/** The three bulk mutations, with their cache refreshes and toasts. */
export function useClientBulkMutations(input: BulkInput) {
  const { selectedIds, tenantId, onClearSelection } = input;
  const queryClient = useQueryClient();

  function refreshLists(): void {
    queryClient.invalidateQueries({ queryKey: ["clients", tenantId] });
    queryClient.invalidateQueries({
      queryKey: ["client-onboarding", tenantId],
    });
  }

  const changeAgency = useMutation({
    mutationFn: (agencyId: string) =>
      updateSelected(selectedIds, { agency_id: agencyId }),
    onSuccess: () => {
      refreshLists();
      toast.success(`הסוכנות עודכנה ל-${selectedIds.length} לקוחות`);
      onClearSelection();
    },
    onError: () => toast.error("שגיאה בעדכון הסוכנות"),
  });

  const updateStatus = useMutation({
    mutationFn: (status: BulkClientStatus) =>
      updateSelected(selectedIds, { status }),
    onSuccess: () => {
      refreshLists();
      toast.success(`הסטטוס עודכן ל-${selectedIds.length} לקוחות`);
      onClearSelection();
    },
    onError: () => toast.error("שגיאה בעדכון הסטטוס"),
  });

  const deleteSelected = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("clients")
        .delete()
        .in("id", selectedIds);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients", tenantId] });
      toast.success(`${selectedIds.length} לקוחות נמחקו בהצלחה`);
      onClearSelection();
      input.onDeleted();
    },
    onError: () => toast.error("שגיאה במחיקת הלקוחות"),
  });

  return { changeAgency, updateStatus, deleteSelected };
}
