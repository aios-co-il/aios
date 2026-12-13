/** The status and stage options the automation pickers offer, per scope. */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  CLIENT_STATUS_OPTIONS,
  ONBOARDING_STATUS_OPTIONS,
  TASK_STATUS_OPTIONS,
  encodeStatusSelection,
  resolveStoredStatusSelection,
  type AutomationStatusKind,
  type StatusStageScope,
} from "../../../../supabase/functions/_shared/automation-status/selection.ts";

export type CatalogOption = {
  kind: AutomationStatusKind;
  value: string;
  label: string;
};

export type CatalogGroup = { label: string; options: Array<CatalogOption> };

type LeadStatus = { status_key: string; label: string };
type PipelineStage = { stage_key: string; label: string };

/**
 * The tenant's active lead statuses and pipeline stages, in their sort order,
 * when `enabled`; `loading` while either is still loading.
 */
export function useLeadCatalog(
  tenantId: string | null | undefined,
  enabled: boolean,
) {
  const { data: leadStatuses = [], isLoading: loadingStatuses } = useQuery({
    queryKey: ["automation-lead-statuses", tenantId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lead_statuses")
        .select("status_key, label")
        .eq("tenant_id", tenantId!)
        .eq("is_active", true)
        .order("sort_order");
      if (error) {
        throw error;
      }
      return data;
    },
    enabled,
  });
  const { data: pipelineStages = [], isLoading: loadingStages } = useQuery({
    queryKey: ["automation-lead-pipeline-stages", tenantId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lead_pipeline_stages")
        .select("stage_key, label")
        .eq("tenant_id", tenantId!)
        .eq("is_active", true)
        .order("sort_order");
      if (error) {
        throw error;
      }
      return data;
    },
    enabled,
  });
  return {
    leadStatuses,
    pipelineStages,
    loading: enabled && (loadingStatuses || loadingStages),
  };
}

const fixedGroup = (
  label: string,
  kind: AutomationStatusKind,
  options: Array<{ value: string; label: string }>,
): CatalogGroup => ({
  label,
  options: options.map((option) => ({
    kind,
    value: option.value,
    label: option.label,
  })),
});

/** The option groups of one scope; a lead has response statuses and funnel stages. */
export function scopeGroups(
  scope: StatusStageScope,
  leadStatuses: Array<LeadStatus>,
  pipelineStages: Array<PipelineStage>,
): Array<CatalogGroup> {
  if (scope === "task") {
    return [fixedGroup("סטטוס משימה", "task_status", TASK_STATUS_OPTIONS)];
  }
  if (scope === "client") {
    return [fixedGroup("סטטוס לקוח", "client_status", CLIENT_STATUS_OPTIONS)];
  }
  if (scope === "onboarding") {
    return [
      fixedGroup("סטטוס קליטה", "onboarding_status", ONBOARDING_STATUS_OPTIONS),
    ];
  }
  return [
    {
      label: "סטטוס תגובה",
      options: leadStatuses.map((status) => ({
        kind: "response_status" as const,
        value: status.status_key,
        label: status.label,
      })),
    },
    {
      label: "שלב במשפך",
      options: pipelineStages.map((stage) => ({
        kind: "pipeline_stage" as const,
        value: stage.stage_key,
        label: stage.label,
      })),
    },
  ];
}

/** Whether the option is selected, directly or through a stored legacy value. */
export function isOptionSelected(
  selected: Array<string>,
  option: CatalogOption,
  options: Array<CatalogOption>,
): boolean {
  const encoded = encodeStatusSelection(option.kind, option.value);
  if (selected.includes(encoded)) {
    return true;
  }
  return selected.some(
    (item) => resolveStoredStatusSelection(item, options) === encoded,
  );
}
