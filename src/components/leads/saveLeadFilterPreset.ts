import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import { leadStagePresetFields } from "@/lib/leadStageFilter";
import type { FilterState } from "./filters/filterTypes";

export interface NewLeadFilterPreset {
  tenantId: string;
  userId: string;
  name: string;
  filters: FilterState;
}

export interface SavePresetCallbacks {
  onSaved: () => void;
  onError: (message: string) => void;
  /** Receives the new preset's id, so the page selects its tab. */
  onApply: (filters: FilterState, presetId: string) => void;
  onOpenChange: (open: boolean) => void;
}

/**
 * Saves the dialog's filters as a new preset, then applies them as that preset and closes
 * the dialog, so saving never leaves the list showing the previous filters or tab. On an
 * insert error the dialog stays open with the error, and the user can retry without
 * re-entering the filters.
 */
export async function saveLeadFilterPreset(
  db: Pick<SupabaseClient<Database>, "from">,
  preset: NewLeadFilterPreset,
  callbacks: SavePresetCallbacks,
): Promise<void> {
  const { data, error } = await db
    .from("lead_filter_presets")
    .insert({
      tenant_id: preset.tenantId,
      user_id: preset.userId,
      name: preset.name,
      filters: toPresetFilters(preset.filters),
    })
    .select("id")
    .single();
  if (error) {
    callbacks.onError(error.message);
    return;
  }
  callbacks.onSaved();
  callbacks.onApply(preset.filters, data.id);
  callbacks.onOpenChange(false);
}

/** Serialises the dialog's filters into the JSON shape stored in `lead_filter_presets.filters`. */
export function toPresetFilters(filters: FilterState): Json {
  return {
    searchQuery: filters.searchQuery || null,
    salesPersonIds: filters.salesPersonIds,
    ...leadStagePresetFields(filters.stageIds),
    stageFilterMode: filters.stageFilterMode,
    responseStatus: filters.responseStatus,
    responseStatusFilterMode: filters.responseStatusFilterMode,
    tagIds: filters.tagIds,
    startDate: filters.startDate?.toISOString() || null,
    endDate: filters.endDate?.toISOString() || null,
    dateField: filters.dateField,
    followUpToday: filters.followUpToday,
    followUpOverdue: filters.followUpOverdue,
    showNotRelevant: filters.showNotRelevant,
  };
}
