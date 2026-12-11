// list_assets: shows the operator exactly which accounts and numbers Meta
// will connect, and which other apps already receive each account's webhooks.
import { graphJson, type GraphList } from "../graph/graph-api.ts";
import { listPhoneNumbers } from "../graph/phone-numbers.ts";
import type { TokenDebug } from "../graph/token-debug.ts";
import { messageOf, reply } from "../respond.ts";
import type { AuthCall } from "../request/auth-call.ts";

type SubscribedApp = {
  id?: string;
  name?: string;
  whatsapp_business_api_data?: { id?: string; name?: string };
};

/** Each account with its name, subscribed apps and numbers. */
export async function listAssets(
  call: AuthCall,
  token: string,
  debug: TokenDebug,
  wabaIds: Array<string>,
  usingSavedToken: boolean,
): Promise<Response> {
  const accounts: Array<Record<string, unknown>> = [];
  for (const wabaId of wabaIds) {
    try {
      accounts.push(
        await describeAccount(wabaId, token, call.app.graphVersion),
      );
    } catch (error) {
      accounts.push({
        waba_id: wabaId,
        error: messageOf(error, "unknown error"),
        phone_numbers: [],
      });
    }
  }
  return reply({
    success: true,
    token_type: debug.type,
    granted_scopes: debug.scopes,
    app_id: call.app.appId,
    using_saved_token: usingSavedToken,
    discovery_limited: !debug.scopes.includes("business_management"),
    accounts,
  });
}

/** One account; a failed phone read fails the account. */
async function describeAccount(
  wabaId: string,
  token: string,
  graphVersion: string,
): Promise<Record<string, unknown>> {
  // Meta delivers webhooks to every app subscribed to a WABA, so an existing
  // provider on the same account means duplicate inbound messages and possibly
  // duplicate automated replies. Show it first.
  const [details, phones, subscribed] = await Promise.all([
    graphJson<{ name?: string }>(
      `${wabaId}?fields=id,name,currency,timezone_id`,
      token,
      undefined,
      graphVersion,
    ).catch(() => ({ id: wabaId, name: undefined })),
    listPhoneNumbers(wabaId, token, graphVersion),
    graphJson<GraphList<SubscribedApp>>(
      `${wabaId}/subscribed_apps`,
      token,
      undefined,
      graphVersion,
    ).catch(() => null),
  ]);
  return {
    waba_id: wabaId,
    name: details?.name ?? null,
    subscribed_apps: subscribed
      ? (subscribed.data ?? []).map((entry) => ({
          id: String(entry?.whatsapp_business_api_data?.id ?? entry?.id ?? ""),
          name: entry?.whatsapp_business_api_data?.name ?? entry?.name ?? null,
        }))
      : null,
    phone_numbers: phones.map((phone) => ({
      id: phone.id,
      display_phone_number: phone.display_phone_number ?? null,
      verified_name: phone.verified_name ?? null,
      quality_rating: phone.quality_rating ?? null,
      platform_type: phone.platform_type ?? null,
      is_on_biz_app: phone.is_on_biz_app === true,
    })),
  };
}
