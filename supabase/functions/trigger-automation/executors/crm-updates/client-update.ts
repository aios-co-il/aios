// The add-client-update step: writes a templated entry on the client card.
import { recordClientCardEntry } from "../../../_shared/client-card/entry.ts";
import { replaceTemplateVariables } from "../../template-variables.ts";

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
