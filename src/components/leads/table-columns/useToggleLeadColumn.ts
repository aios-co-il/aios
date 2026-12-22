/**
 * Saves a lead table column's visibility for the tenant: updates the stored
 * field when one exists, else inserts it; required columns are never saved.
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  LEAD_TABLE_COLUMN_FIELDS,
  leadTableColumnVisibilityKey,
} from "@/lib/leadTableColumns";
import type { StoredField } from "./useStoredLeadColumns";

export type ColumnToggle = {
  key: string;
  visible: boolean;
  label: string;
  type: string;
};

async function saveToggle(
  tenantId: string | null,
  existingFields: Array<StoredField>,
  { key, visible, label, type }: ColumnToggle,
): Promise<void> {
  if (!tenantId) {
    throw new Error("חסר ארגון");
  }
  const catalog = LEAD_TABLE_COLUMN_FIELDS.find(
    (field) => leadTableColumnVisibilityKey(field) === key,
  );
  if (catalog?.required) {
    return;
  }

  const existing = existingFields.find((field) => field.field_key === key);
  if (existing) {
    const { error } = await supabase
      .from("custom_fields")
      .update({ is_visible: visible })
      .eq("id", existing.id);
    if (error) {
      throw error;
    }
    return;
  }

  const { error } = await supabase.from("custom_fields").insert({
    tenant_id: tenantId,
    entity_type: "lead",
    field_key: key,
    field_label: label,
    field_type: type,
    is_visible: visible,
    is_required: false,
  });
  if (error) {
    throw error;
  }
}

/** The toggle mutation, refreshing the field lists or showing the error. */
export function useToggleLeadColumn(
  tenantId: string | null,
  existingFields: Array<StoredField>,
) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (toggle: ColumnToggle) =>
      saveToggle(tenantId, existingFields, toggle),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["custom-fields", tenantId] });
      queryClient.invalidateQueries({
        queryKey: ["custom-field-labels", tenantId],
      });
    },
    onError: (error: Error) => {
      toast({
        title: "לא ניתן לעדכן עמודות",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}
