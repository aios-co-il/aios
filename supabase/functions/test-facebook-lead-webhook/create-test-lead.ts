import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { fetchFirstActiveLeadStageKey } from "../_shared/lead-pipeline-stage.ts";

/** Builds and inserts a synthetic Facebook test lead for the target tenant. */
export async function createTestFacebookLead(
  supabase: SupabaseClient,
  input: {
    targetTenantId: string;
    formId: string | undefined;
    agencyId: string | null | undefined;
  },
): Promise<{ leadId: string } | { error: string; status: number }> {
  const initialStage = await fetchFirstActiveLeadStageKey(
    supabase,
    input.targetTenantId,
  );
  if (!initialStage.ok) {
    return { error: "No active lead pipeline stage for tenant", status: 500 };
  }

  const fakeLeadgenId = `test_${Date.now()}`;
  const { data: newLead, error: insertError } = await supabase
    .from("leads")
    .insert({
      company_name: `Test Lead ${new Date().toLocaleTimeString()}`,
      contact_name: "Test Contact",
      email: "test@example.com",
      phone: "0501234567",
      source: "paid_ads",
      status: initialStage.stageKey,
      tenant_id: input.targetTenantId,
      agency_id: input.agencyId || null,
      notes: `Test Facebook Lead\nFake Leadgen ID: ${fakeLeadgenId}\nForm ID: ${input.formId || "not specified"}`,
    })
    .select("id")
    .single();

  if (insertError) {
    console.error("Error inserting lead:", insertError);
    return { error: "Failed to insert lead", status: 500 };
  }

  return { leadId: newLead.id };
}
