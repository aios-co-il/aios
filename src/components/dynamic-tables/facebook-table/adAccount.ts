import { supabase } from "@/integrations/supabase/client";

/** An ad account as get-facebook-ad-accounts returns it. */
export interface AdAccount {
  id: string;
  name: string;
  account_status?: number;
  currency?: string;
  business_id?: string | null;
  business_name?: string | null;
}

/** The numeric account id of "act_123" or "123", or "" when invalid. */
export function normalizeAdAccountId(value: string): string {
  const trimmed = value.trim();
  return /^(?:act_)?\d+$/i.test(trimmed) ? trimmed.replace(/^act_/i, "") : "";
}

/** The Hebrew label of a Facebook account status. */
export function accountStatusLabel(status?: number): string {
  return status === 1 ? "פעיל" : status ? `סטטוס ${status}` : "סטטוס לא זמין";
}

/**
 * Looks one ad account up through the chosen Facebook connection; throws
 * with the edge function's message when it cannot.
 */
export async function fetchAdAccount(
  integrationId: string,
  normalizedId: string,
): Promise<AdAccount> {
  const response = await supabase.functions.invoke("get-facebook-ad-accounts", {
    method: "POST",
    body: { integration_id: integrationId, ad_account_id: normalizedId },
  });
  if (response.error) {
    throw response.error;
  }
  if (response.data?.error) {
    throw new Error(response.data.message || response.data.error);
  }
  const account = response.data?.ad_account || response.data?.ad_accounts?.[0];
  if (!account) {
    throw new Error("לא התקבלו פרטי חשבון");
  }
  return account;
}
