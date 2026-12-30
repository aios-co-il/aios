import { tenantUserAccess } from "../../_shared/auth/tenant-access.ts";
import { openAiKeyFor } from "../../_shared/org-keys/paying-org.ts";
import { serviceClient } from "../../_shared/supabase-clients.ts";

/** The OpenAI key that reads the invoices: the org's own only for its member, AIOS's otherwise. */
export async function invoiceReaderKey(
  tenantId: string,
  userId: string,
): Promise<string | null> {
  const access = await tenantUserAccess(serviceClient(), tenantId, userId);
  return await openAiKeyFor(
    access.member || access.superAdmin ? tenantId : undefined,
  );
}
