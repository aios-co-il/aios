import {
  recordAttempt,
  toolInput,
  type ApprovalRun,
  type ToolInput,
} from "../run.ts";

/** The tenant's automation the approved input names; throws when missing. */
export async function loadTenantAutomation(run: ApprovalRun, inp: ToolInput) {
  if (!inp.automation_id) {
    throw new Error("automation_id required");
  }
  const { data: auto } = await run.supabase
    .from("automations")
    .select("id, name, tenant_id, is_flow, trigger_type")
    .eq("id", inp.automation_id)
    .eq("tenant_id", run.row.tenant_id)
    .maybeSingle();
  if (!auto) {
    throw new Error("automation_not_found");
  }
  return auto;
}

/** Turns the automation on or off. */
export async function toggleAutomation(run: ApprovalRun): Promise<Response> {
  const inp = toolInput(run);
  return await recordAttempt(run, async () => {
    await loadTenantAutomation(run, inp);
    const { data, error } = await run.supabase
      .from("automations")
      .update({ active: !!inp.active })
      .eq("id", inp.automation_id)
      .eq("tenant_id", run.row.tenant_id)
      .select("id, name, active")
      .single();
    if (error) {
      throw error;
    }
    return data;
  });
}

/** Deletes the automation. */
export async function deleteAutomation(run: ApprovalRun): Promise<Response> {
  const inp = toolInput(run);
  return await recordAttempt(run, async () => {
    const auto = await loadTenantAutomation(run, inp);
    const { error } = await run.supabase
      .from("automations")
      .delete()
      .eq("id", inp.automation_id)
      .eq("tenant_id", run.row.tenant_id);
    if (error) {
      throw error;
    }
    return { deleted: inp.automation_id, name: auto.name };
  });
}
