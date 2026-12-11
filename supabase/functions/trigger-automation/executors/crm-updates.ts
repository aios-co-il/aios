import { recordClientCardEntry } from "../../_shared/client-card/entry.ts";
import { replaceTemplateVariables } from "../template-variables.ts";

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

// Execute add client update action
export async function executeAddClientUpdate(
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

  const clientId = data.client_id;

  if (!clientId) {
    throw new Error("לא נמצא לקוח לעדכון");
  }

  // Get client data for template
  const { data: client } = await supabase
    .from("clients")
    .select("*")
    .eq("id", clientId)
    .single();

  if (!client) {
    throw new Error("לקוח לא נמצא");
  }

  // Replace template variables
  const updateContent = replaceTemplateVariables(
    update_template,
    {
      ...data,
      ...client,
    },
    tenantSlug,
  );

  // record_client_card_entry checks the client is in this tenant, marks the
  // row as an automation entry (never counted as client contact) and
  // attributes it to the client's campaigner, else the tenant owner.
  try {
    const entry = await recordClientCardEntry(supabase, {
      tenantId,
      clientId,
      content: updateContent,
      source: "automation",
    });
    return {
      success: true,
      update_id: entry.entryId,
      content: updateContent,
    };
  } catch (insertError) {
    console.error("Error inserting client update:", insertError);
    const reason =
      insertError instanceof Error ? insertError.message : String(insertError);
    throw new Error(`שגיאה בשמירת עדכון: ${reason}`);
  }
}
