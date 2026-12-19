import { asRecord } from "../_shared/provider-json.ts";

/** Read the existing optional selectors after the handler authenticates its caller. */
export async function requestedAccount(req: Request) {
  const url = new URL(req.url);
  const requestBody =
    req.method === "POST" ? asRecord(await req.json().catch(() => ({}))) : {};
  const requestedIntegrationId =
    (typeof requestBody.integration_id === "string"
      ? requestBody.integration_id
      : url.searchParams.get("integration_id")
    )?.trim() || null;
  const rawAdAccountId =
    (typeof requestBody.ad_account_id === "string"
      ? requestBody.ad_account_id
      : url.searchParams.get("ad_account_id")
    )?.trim() || "";
  const validAdAccountId = /^(?:act_)?\d+$/i.test(rawAdAccountId);
  const requestedAdAccountId = validAdAccountId
    ? rawAdAccountId.replace(/^act_/i, "")
    : "";

  return { rawAdAccountId, requestedIntegrationId, requestedAdAccountId };
}
