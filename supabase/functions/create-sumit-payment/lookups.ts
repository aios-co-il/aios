import { tenantUserAccess } from "../_shared/auth/tenant-access.ts";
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

/** The client and its tenant, for a caller who belongs to that tenant or is a super admin. */
export type CallerClient = { tenantId: string; client: PaymentClient };

/**
 * The client by id, when the caller may act for its tenant. The tenant comes
 * from the client, so a user of several tenants works in each of them; a
 * client of a tenant the caller is not in answers 404 like a missing one.
 */
export async function findCallerClient(
  supabase: DbClient,
  userId: string,
  clientId: string,
): Promise<CallerClient> {
  const { data: client, error: clientError } = await supabase
    .from("clients")
    .select("id, name, email, phone, contact_name, tenant_id")
    .eq("id", clientId)
    .maybeSingle();

  if (clientError || !client?.tenant_id) {
    console.error("Error getting client:", clientError);
    throw new HttpError(404, "Client not found");
  }
  const access = await tenantUserAccess(supabase, client.tenant_id, userId);
  if (!access.member && !access.superAdmin) {
    console.error("Caller is not in the client's tenant");
    throw new HttpError(404, "Client not found");
  }
  const { tenant_id: tenantId, ...paymentClient } = client;
  return { tenantId, client: paymentClient };
}

/**
 * The API key and company id of the tenant's active Sumit integration; 400
 * without them. The settings page saves them in the `api_key` and
 * `company_id` columns; an older row may hold them in its `settings` JSON.
 */
export async function findSumitCredentials(
  supabase: DbClient,
  tenantId: string,
): Promise<SumitCredentials> {
  const { data: integration, error: integrationError } = await supabase
    .from("tenant_integrations")
    .select("api_key, company_id, settings")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "sumit")
    .eq("is_active", true)
    .maybeSingle();

  if (integrationError || !integration) {
    console.error("Error getting Sumit integration:", integrationError);
    throw new HttpError(
      400,
      "Sumit integration not configured. Please set up Sumit in Accounting Settings.",
    );
  }

  const apiKey =
    integration.api_key || settingsField(integration.settings, "api_key");
  const companyId =
    integration.company_id || settingsField(integration.settings, "company_id");
  if (!apiKey || !companyId) {
    console.error("Missing Sumit credentials");
    throw new HttpError(
      400,
      "Missing Sumit API Key or Company ID. Please configure in Accounting Settings.",
    );
  }
  return { apiKey, companyId };
}

/** A credential kept in the settings JSON as a string or a number. */
function settingsField(settings: unknown, key: string): string | undefined {
  if (typeof settings !== "object" || settings === null) {
    return undefined;
  }
  const value = Reflect.get(settings, key);
  if (typeof value === "number") {
    return String(value);
  }
  return typeof value === "string" && value ? value : undefined;
}
