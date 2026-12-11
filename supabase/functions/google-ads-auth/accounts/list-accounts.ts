import { type AdsIntegration, adminClient, jsonResponse } from "../context.ts";
import { refreshIntegrationToken } from "../tokens/refresh-integration.ts";
import { getAccessibleGoogleAdsIntegrations } from "./accessible-integrations.ts";
import type { AdsAccount } from "./ads-search.ts";
import { fetchAccountsForIntegration } from "./fetch-accounts.ts";

/** An account with the connection (tenant_integrations row) it came from. */
type ConnectionAccount = AdsAccount & {
  integration_id: string;
  integration_user_id: string | undefined;
  integration_email: string | null;
};

/** Every Google Ads account the user can reach from this tenant (the `get_accounts` action). */
export async function listAdsAccounts(
  tenantId: string,
  userId: string,
): Promise<Response> {
  const serviceClient = adminClient();
  const integrations = await getAccessibleGoogleAdsIntegrations(
    serviceClient,
    tenantId,
    userId,
  );
  if (integrations.length === 0) {
    return jsonResponse({ error: "Google Ads not connected", accounts: [] });
  }

  const refreshed = await Promise.all(
    integrations.map(async (integration) => {
      if (
        integration.settings?.expires_at &&
        new Date(integration.settings.expires_at) < new Date()
      ) {
        return await refreshIntegrationToken(serviceClient, integration);
      }
      return integration;
    }),
  );

  // The table-create dialog pins the exact connection (integrationId) on the table,
  // which is what makes per-user and shared connections work at sync time.
  const perConnection = await Promise.all(refreshed.map(connectionAccounts));
  return jsonResponse({ accounts: preferOwnConnection(perConnection, userId) });
}

/** One connection's accounts, each annotated with that connection. */
async function connectionAccounts(
  integration: AdsIntegration,
): Promise<Array<ConnectionAccount>> {
  const accounts = await fetchAccountsForIntegration(integration);
  return accounts.map((account) => ({
    ...account,
    integration_id: integration.id,
    integration_user_id: integration.user_id,
    integration_email: integration.settings?.google_email || null,
  }));
}

/**
 * One entry per account id. When several connections reach an account, the
 * user's own connection wins, so "my report" uses my login by default.
 */
function preferOwnConnection(
  perConnection: Array<Array<ConnectionAccount>>,
  userId: string,
): Array<ConnectionAccount> {
  const byId = new Map<string, ConnectionAccount>();
  for (const accounts of perConnection) {
    for (const account of accounts) {
      const existing = byId.get(account.id);
      if (!existing) {
        byId.set(account.id, account);
        continue;
      }
      const existingIsOwn = existing.integration_user_id === userId;
      const accountIsOwn = account.integration_user_id === userId;
      if (accountIsOwn && !existingIsOwn) {
        byId.set(account.id, account);
      }
    }
  }
  return Array.from(byId.values());
}
