import { googleConfig, type SyncDb } from "../context.ts";
import { postSearchStream, type AdsApi } from "../gaql/search.ts";
import { patchIntegrationSettings } from "../settings-patch.ts";
import type { TableSettings } from "../request/table.ts";

/** Google's answer to the first campaign query. */
export type FirstAnswer = { status: number; data: unknown };

/**
 * Runs the campaign query once and stores what Google returned as
 * `last_sync_diag` (HTTP status, whether the secrets are present, never their
 * values, and the first 1,500 characters), so failures are debuggable from the DB.
 */
export async function firstCampaignSearch(
  admin: SyncDb,
  api: AdsApi,
  query: string,
  table: { id: string; settings: TableSettings; window: string },
): Promise<FirstAnswer> {
  const searchResponse = await postSearchStream(api, query);
  const rawText = await searchResponse.text();
  let data: unknown = null;
  try {
    data = JSON.parse(rawText);
  } catch {
    data = null;
  }
  console.log(
    `[sync-google-ads] table=${table.id} customer=${api.customerId} login=${api.loginCustomerId} status=${searchResponse.status} dateRange=${table.window}`,
  );
  console.log(`[sync-google-ads] response preview:`, rawText.slice(0, 800));
  const { developerToken, clientId } = googleConfig();
  try {
    await patchIntegrationSettings(
      admin,
      table.id,
      {
        last_sync_diag: {
          at: new Date().toISOString(),
          http_status: searchResponse.status,
          dev_token_present: !!developerToken,
          client_id_present: !!clientId,
          login_customer_id: api.loginCustomerId,
          customer_id: api.customerId,
          body: rawText.slice(0, 1500),
        },
      },
      table.settings,
    );
  } catch {
    /* diagnostics are best-effort */
  }
  return { status: searchResponse.status, data };
}
