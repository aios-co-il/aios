import { fetchUserData, userDataOf } from "../dataforseo.ts";
import type { Db } from "../db.ts";
import { json } from "../responses.ts";

/** Fresh DataForSEO account data, also written back to the stored settings. */
async function dataforSeoAccount(
  db: Db,
  integrationId: string,
  settings: { email: string; password: string },
): Promise<Response> {
  const accountResponse = await fetchUserData(
    settings.email,
    settings.password,
  );
  if (!accountResponse.ok) {
    return json({ error: "Failed to get account info" }, 400);
  }
  const userData = userDataOf(await accountResponse.json());
  await db
    .from("tenant_integrations")
    .update({
      settings: {
        ...settings,
        balance: userData?.money?.balance,
        currency: userData?.money?.currency,
        login: userData?.login,
      },
    })
    .eq("id", integrationId);
  return json({
    provider: "dataforseo",
    login: userData?.login,
    balance: userData?.money?.balance,
    currency: userData?.money?.currency || "USD",
    limits: userData?.limits,
  });
}

/** The old SerpApi account's plan and usage. */
async function serpApiAccount(apiKey: string): Promise<Response> {
  const accountUrl = `https://serpapi.com/account.json?api_key=${apiKey}`;
  const accountResponse = await fetch(accountUrl);
  if (!accountResponse.ok) {
    return json({ error: "Failed to get account info" }, 400);
  }
  const accountInfo = await accountResponse.json();
  return json({
    provider: "serpapi",
    account_email: accountInfo.account_email,
    plan: accountInfo.plan,
    searches_per_month: accountInfo.searches_per_month,
    this_month_searches: accountInfo.this_month_usage,
    remaining_searches:
      accountInfo.searches_per_month - accountInfo.this_month_usage,
  });
}

/** action=account: the active DataForSEO account, else the active old SerpApi one. */
export async function accountAction(
  db: Db,
  tenantId: string,
): Promise<Response> {
  const { data: dataforSeoIntegration } = await db
    .from("tenant_integrations")
    .select("id, settings")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "dataforseo")
    .eq("is_active", true)
    .single();
  const settings: { email: string; password: string } | null =
    dataforSeoIntegration?.settings;
  if (dataforSeoIntegration && settings?.email && settings?.password) {
    return await dataforSeoAccount(db, dataforSeoIntegration.id, settings);
  }

  const { data: serpIntegration } = await db
    .from("tenant_integrations")
    .select("api_key")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "serpapi")
    .eq("is_active", true)
    .single();
  if (serpIntegration?.api_key) {
    return await serpApiAccount(serpIntegration.api_key);
  }
  return json({ error: "No integration configured" }, 400);
}
