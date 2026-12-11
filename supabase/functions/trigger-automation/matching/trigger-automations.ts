/** Automation ids other orgs shared into this one. */
export async function readSharedAutomationIds(
  supabase: any,
  tenantId: string | undefined,
): Promise<Array<string>> {
  const { data: sharedRows } = await supabase
    .from("automation_shared_tenants")
    .select("automation_id")
    .eq("tenant_id", tenantId);
  return (sharedRows || []).map((r: any) => r.automation_id);
}

/** Own rows, or own and shared rows when anything was shared in. */
export function ownOrShared(
  query: any,
  tenantId: string | undefined,
  sharedIds: Array<string>,
  idColumn: string,
) {
  return sharedIds.length > 0
    ? query.or(
        `tenant_id.eq.${tenantId},${idColumn}.in.(${sharedIds.join(",")})`,
      )
    : query.eq("tenant_id", tenantId);
}

async function readExtraTriggerAutomations(
  supabase: any,
  payload: any,
  sharedIds: Array<string>,
  automations: Array<any>,
): Promise<void> {
  const query = ownOrShared(
    supabase
      .from("automations")
      .select("*")
      .eq("active", true)
      .eq("is_flow", false)
      .contains("configuration", { trigger_types: [payload.trigger_type] }),
    payload.tenant_id,
    sharedIds,
    "id",
  );
  const { data: extraTriggerAutomations, error: extraTriggerError } =
    await query;
  if (extraTriggerError) {
    console.error(
      "Error fetching multi-trigger automations:",
      extraTriggerError,
    );
    return;
  }
  if (!extraTriggerAutomations) {
    return;
  }
  const seen = new Set(automations.map((row: any) => row.id));
  for (const row of extraTriggerAutomations) {
    if (row.is_flow || seen.has(row.id)) {
      continue;
    }
    const types = row.configuration?.trigger_types;
    if (!Array.isArray(types) || !types.includes(payload.trigger_type)) {
      continue;
    }
    automations.push(row);
    seen.add(row.id);
  }
}

/**
 * Active non-flow automations for the trigger type, own or shared, plus those
 * that list it in `configuration.trigger_types`. Flows match only through
 * their trigger step, which checks group, keyword and source.
 */
export async function findTriggerAutomations(
  supabase: any,
  payload: any,
  sharedIds: Array<string>,
): Promise<Array<any>> {
  const { data: foundAutomations, error: fetchError } = await ownOrShared(
    supabase
      .from("automations")
      .select("*")
      .eq("trigger_type", payload.trigger_type)
      .eq("active", true),
    payload.tenant_id,
    sharedIds,
    "id",
  );
  if (fetchError) {
    console.error("Error fetching automations:", fetchError);
    throw fetchError;
  }
  const automations = (foundAutomations || []).filter((a: any) => !a.is_flow);
  await readExtraTriggerAutomations(supabase, payload, sharedIds, automations);
  return automations;
}
