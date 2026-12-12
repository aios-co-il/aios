// list_google_ads_accounts: the connection's Google Ads client accounts,
// through Make's RPC for the google-ads app; manager (MCC) accounts are left out.
import { makeBaseUrl } from "../make-client.ts";
import type { ActionInput, ActionOutcome } from "../request.ts";

/** The accounts, or an empty list marked as a fallback when the RPC fails. */
export async function listGoogleAdsAccounts({
  fields,
  account,
}: ActionInput): Promise<ActionOutcome> {
  const { connection_id } = fields;
  if (!connection_id) {
    return { error: "Connection ID is required" };
  }
  const rpcUrl = `${makeBaseUrl(account.region)}/rpcs/google-ads/1/listCustomers`;

  try {
    const rpcResponse = await fetch(rpcUrl, {
      method: "POST",
      headers: {
        Authorization: `Token ${account.apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        data: {},
        scope: { connectionId: parseInt(connection_id) },
      }),
    });

    if (!rpcResponse.ok) {
      const errorText = await rpcResponse.text();
      console.error(`RPC error: ${rpcResponse.status} - ${errorText}`);
      return {
        result: {
          accounts: [],
          error: `RPC failed: ${rpcResponse.status}`,
          fallback: true,
        },
      };
    }

    const accounts = clientAccounts(await rpcResponse.json());
    return { result: { accounts, total: accounts.length } };
  } catch (rpcError) {
    console.error(`RPC call failed:`, rpcError);
    return {
      result: { accounts: [], error: String(rpcError), fallback: true },
    };
  }
}

/** The RPC's { label, value }-like items as accounts, without managers or ids. */
function clientAccounts(rpcData: unknown) {
  return (Array.isArray(rpcData) ? rpcData : [])
    .map((item: any) => ({
      id: String(item.value || item.id || item.customerId || ""),
      name: String(item.label || item.name || item.descriptiveName || ""),
      manager: item.manager === true || item.isManager === true,
    }))
    .filter((acc: any) => acc.id && !acc.manager);
}
