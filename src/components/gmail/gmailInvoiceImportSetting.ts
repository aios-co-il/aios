import { supabase } from "@/integrations/supabase/client";

/** The user's import setting, or null before they first turn it on. */
export async function fetchImportSetting(userId: string) {
  const { data, error } = await supabase
    .from("gmail_invoice_imports")
    .select("enabled, label_name, last_run_at, last_imported_count, last_error")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data;
}

/** Creates the user's setting in this tenant, or changes the one they have. */
export async function saveImportSetting(
  userId: string,
  tenantId: string,
  values: { enabled: boolean; label_name: string },
  exists: boolean,
) {
  const { error } = exists
    ? await supabase
        .from("gmail_invoice_imports")
        .update(values)
        .eq("user_id", userId)
    : await supabase
        .from("gmail_invoice_imports")
        .insert({ user_id: userId, tenant_id: tenantId, ...values });
  if (error) {
    throw error;
  }
}
