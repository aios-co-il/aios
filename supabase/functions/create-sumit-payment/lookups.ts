import type { DbClient } from "../_shared/supabase-clients.ts";
import { HttpError } from "./http.ts";

/** The client fields the payment page shows. */
export type PaymentClient = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  contact_name: string | null;
};

/** The Sumit account a tenant's payment pages are created in. */
export type SumitCredentials = { apiKey: string; companyId: string };

/** The caller's tenant; 400 when they belong to none (or, with `.single()`, to several). */
export async function findTenantId(
  supabase: DbClient,
  userId: string,
): Promise<string> {
  const { data: tenantUser, error: tenantError } = await supabase
    .from("tenant_users")
    .select("tenant_id")
    .eq("user_id", userId)
    .single();

  if (tenantError || !tenantUser) {
    console.error("Error getting tenant:", tenantError);
    throw new HttpError(400, "Could not find user tenant");
  }
  return tenantUser.tenant_id;
}

/** The tenant's client; 404 when it is not theirs. */
export async function findClient(
  supabase: DbClient,
  tenantId: string,
  clientId: string,
): Promise<PaymentClient> {
  const { data: client, error: clientError } = await supabase
    .from("clients")
    .select("id, name, email, phone, contact_name")
    .eq("id", clientId)
    .eq("tenant_id", tenantId)
    .single();

  if (clientError || !client) {
    console.error("Error getting client:", clientError);
    throw new HttpError(404, "Client not found");
  }
  return client;
}

/** The API key and company id in the tenant's active Sumit integration settings; 400 without them. */
export async function findSumitCredentials(
  supabase: DbClient,
  tenantId: string,
): Promise<SumitCredentials> {
  const { data: integration, error: integrationError } = await supabase
    .from("tenant_integrations")
    .select("settings")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "sumit")
    .eq("is_active", true)
    .single();

  if (integrationError || !integration) {
    console.error("Error getting Sumit integration:", integrationError);
    throw new HttpError(
      400,
      "Sumit integration not configured. Please set up Sumit in Accounting Settings.",
    );
  }

  // Moved as is: the settings JSON is trusted to hold strings, as before the split.
  const sumitSettings = integration.settings as {
    api_key?: string;
    company_id?: string;
  };
  const apiKey = sumitSettings?.api_key;
  const companyId = sumitSettings?.company_id;
  if (!apiKey || !companyId) {
    console.error("Missing Sumit credentials");
    throw new HttpError(
      400,
      "Missing Sumit API Key or Company ID. Please configure in Accounting Settings.",
    );
  }
  return { apiKey, companyId };
}
