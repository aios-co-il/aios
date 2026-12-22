/** Active pipeline stage rows for fake Supabase `lead_pipeline_stages` reads. */
export function leadPipelineStagesForTenant(
  tenantId: string,
  stageKey = "new",
): Array<Record<string, unknown>> {
  return [
    {
      tenant_id: tenantId,
      stage_key: stageKey,
      label: "New",
      is_active: true,
      sort_order: 0,
    },
  ];
}

/** REST key used by sync-facebook-leads characterization network mocks. */
export const CHARACTERIZATION_PIPELINE_STAGES_KEY =
  "GET lead_pipeline_stages:stage_key,label|is_active,tenant_id";

export function characterizationPipelineStageRows(): Array<
  Record<string, unknown>
> {
  return [{ stage_key: "new", label: "New" }];
}
