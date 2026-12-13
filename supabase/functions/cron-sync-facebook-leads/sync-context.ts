// What every step of a cron-sync-facebook-leads run shares: the service-role
// client, the URL and key that call trigger-automation, and the run's totals.

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

export interface FormMapping {
  form_id: string;
  form_name: string;
  agency_id: string;
  client_id?: string | null;
  create_crm_lead?: boolean;
  sales_person_id?: string | null;
  tag_id?: string | null;
  field_mappings: Record<string, string>;
}

export interface IntegrationSettings {
  form_mappings?: Record<string, FormMapping>;
  pages?: Array<{ id: string; name: string; access_token: string }>;
}

export type SyncContext = {
  supabase: any;
  supabaseUrl: string;
  supabaseKey: string;
  totals: { synced: number; skipped: number; errors: Array<string> };
};

/** Posts a trigger-automation request with the service-role key. */
export function postTrigger(
  ctx: SyncContext,
  payload: Record<string, unknown>,
): Promise<Response> {
  return fetch(`${ctx.supabaseUrl}/functions/v1/trigger-automation`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${ctx.supabaseKey}`,
    },
    body: JSON.stringify(payload),
  });
}

/** Facebook's field_data as a name → first value map. */
export function parseFieldData(fbLead: any): Record<string, string> {
  const fieldData: Record<string, string> = {};
  if (fbLead.field_data) {
    for (const field of fbLead.field_data) {
      fieldData[field.name] = field.values?.[0] || "";
    }
  }
  return fieldData;
}

/** fb_<field> copies of the form fields, so templates like {{fb_full name}} work. */
export function fbFieldsOf(
  fieldData: Record<string, string>,
): Record<string, string> {
  const fbFields: Record<string, string> = {};
  for (const [k, v] of Object.entries(fieldData)) {
    fbFields[`fb_${k}`] = v;
  }
  return fbFields;
}
