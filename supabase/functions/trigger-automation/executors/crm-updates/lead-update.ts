// The add-lead-update step: writes a templated update on the lead.
import { replaceTemplateVariables } from "../../template-variables.ts";

// Execute add lead update action
export async function executeAddLeadUpdate(
  supabase: any,
  config: any,
  data: any,
  tenantId: string,
) {
  const { update_template } = config;

  if (!update_template) {
    throw new Error("תבנית עדכון לא הוגדרה");
  }

  // Get tenant slug for links
  const { data: tenant } = await supabase
    .from("tenants")
    .select("slug")
    .eq("id", tenantId)
    .single();
  const tenantSlug = tenant?.slug;

  const leadId = data.lead_id || data.id;

  if (!leadId) {
    throw new Error("לא נמצא ליד לעדכון");
  }

  // Get lead data for template
  const { data: lead } = await supabase
    .from("leads")
    .select("*")
    .eq("id", leadId)
    .eq("tenant_id", tenantId)
    .single();

  if (!lead) {
    throw new Error("ליד לא נמצא");
  }

  // Replace template variables
  const updateContent = replaceTemplateVariables(
    update_template,
    {
      ...data,
      ...lead,
    },
    tenantSlug,
  );

  // Get a system user ID for the update (we'll use the first owner in the tenant)
  const { data: ownerRole } = await supabase
    .from("user_roles")
    .select("user_id")
    .eq("tenant_id", tenantId)
    .eq("role", "owner")
    .limit(1)
    .maybeSingle();

  const userId = ownerRole?.user_id || data.user_id;

  if (!userId) {
    throw new Error("לא נמצא משתמש לשמירת העדכון");
  }

  // Insert update into lead_updates table
  const { data: insertedUpdate, error: insertError } = await supabase
    .from("lead_updates")
    .insert({
      lead_id: leadId,
      user_id: userId,
      content: updateContent,
    })
    .select()
    .single();

  if (insertError) {
    console.error("Error inserting lead update:", insertError);
    throw new Error(`שגיאה בשמירת עדכון: ${insertError.message}`);
  }

  return {
    success: true,
    update_id: insertedUpdate.id,
    content: updateContent,
  };
}
