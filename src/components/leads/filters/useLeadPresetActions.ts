import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { saveLeadFilterPreset, toPresetFilters } from "../saveLeadFilterPreset";
import type { FilterState, LeadFiltersDialogProps } from "./filterTypes";

type PresetProps = Pick<
  LeadFiltersDialogProps,
  "onApply" | "onOpenChange" | "editingPreset" | "onPresetUpdated"
>;

/** Saving the dialog's filters as a new preset, or into the preset being edited. */
export function useLeadPresetActions(
  filters: FilterState,
  { onApply, onOpenChange, editingPreset, onPresetUpdated }: PresetProps,
) {
  const { toast } = useToast();
  const { tenantId } = useCurrentTenant();
  const { userId } = useCurrentUser();
  const queryClient = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  function invalidatePresets() {
    queryClient.invalidateQueries({
      queryKey: ["lead-filter-presets", tenantId],
    });
  }

  async function handleSavePreset(presetName: string) {
    if (!tenantId || !userId) {
      toast({
        title: "לא זוהה משתמש או ארגון — רענן את העמוד ונסה שוב",
        variant: "destructive",
      });
      return;
    }
    setIsSaving(true);
    try {
      await saveLeadFilterPreset(
        supabase,
        { tenantId, userId, name: presetName, filters },
        {
          onSaved: () => {
            toast({ title: "פריסט נשמר בהצלחה" });
            invalidatePresets();
          },
          onError: (message) =>
            toast({
              title: "שגיאה בשמירת פריסט",
              description: message,
              variant: "destructive",
            }),
          onApply,
          onOpenChange,
        },
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUpdatePreset() {
    if (!editingPreset || !tenantId) {
      return;
    }
    setIsUpdating(true);
    try {
      // RLS lets a user update only their own presets.
      const { error } = await supabase
        .from("lead_filter_presets")
        .update({ filters: toPresetFilters(filters) })
        .eq("id", editingPreset.id);
      if (error) {
        throw error;
      }
      toast({ title: "פריסט עודכן בהצלחה" });
      invalidatePresets();
      onPresetUpdated?.();
      onOpenChange(false);
    } catch (error) {
      toast({
        title: "שגיאה בעדכון פריסט",
        description: (error as { message?: string }).message,
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  }

  return { isSaving, isUpdating, handleSavePreset, handleUpdatePreset };
}
